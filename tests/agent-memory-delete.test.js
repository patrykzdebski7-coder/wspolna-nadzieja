import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { registerAgent } from "../agent.js";

async function startServer(t, { failAudit = false, hasMemory = true } = {}) {
  const previousToken = process.env.OWNER_ACCESS_TOKEN;
  process.env.OWNER_ACCESS_TOKEN = "test-owner-token";
  t.after(() => {
    if (previousToken === undefined) delete process.env.OWNER_ACCESS_TOKEN;
    else process.env.OWNER_ACCESS_TOKEN = previousToken;
  });
  const calls = [];
  let deleted = false;
  let pendingDelete = false;
  const query = async (sql, params = []) => {
    const statement = String(sql);
    calls.push({ sql: statement, params });
    if (statement === "BEGIN") pendingDelete = false;
    if (statement === "DELETE FROM agent_memory WHERE id=$1 RETURNING id,source_task_id,category") {
      if (!hasMemory || deleted || pendingDelete) return { rows: [], rowCount: 0 };
      pendingDelete = true;
      return { rows: [{ id: params[0], source_task_id: "task-42", category: "learning" }], rowCount: 1 };
    }
    if (statement.includes("INSERT INTO agent_audit") && failAudit) throw new Error("audit unavailable");
    if (statement === "COMMIT") { deleted = pendingDelete || deleted; pendingDelete = false; }
    if (statement === "ROLLBACK") pendingDelete = false;
    return { rows: [], rowCount: 1 };
  };
  const pool = {
    query,
    connect: async () => ({ query, release() { calls.push({ sql: "RELEASE", params: [] }); } })
  };
  const app = express();
  app.use(express.json());
  registerAgent(app, { pool, isDbReady: () => true, askGroq: async () => "unused", model: "test-model" });
  const server = app.listen(0);
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise(resolve => server.once("listening", resolve));
  return {
    base: "http://127.0.0.1:" + server.address().port,
    calls,
    isDeleted: () => deleted,
    headers: { "x-owner-token": "test-owner-token" }
  };
}

test("owner memory deletion validates IDs before opening a database transaction", async t => {
  const app = await startServer(t);
  const response = await fetch(app.base + "/api/agent/memory/1%20OR%201=1", { method: "DELETE", headers: app.headers });
  assert.equal(response.status, 400);
  assert.ok(!app.calls.some(call => call.sql === "BEGIN"));
  assert.ok(!app.calls.some(call => call.sql === "DELETE FROM agent_memory WHERE id=$1 RETURNING id,source_task_id,category"));
});

test("memory deletion and its audit event commit atomically", async t => {
  const app = await startServer(t);
  const response = await fetch(app.base + "/api/agent/memory/9", { method: "DELETE", headers: app.headers });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { deleted: true });
  assert.equal(app.isDeleted(), true);
  const begin = app.calls.findIndex(call => call.sql === "BEGIN");
  const deletion = app.calls.findIndex(call => call.sql === "DELETE FROM agent_memory WHERE id=$1 RETURNING id,source_task_id,category");
  const audit = app.calls.findIndex(call => call.sql.includes("INSERT INTO agent_audit"));
  const commit = app.calls.findIndex(call => call.sql === "COMMIT");
  assert.ok(begin >= 0 && deletion > begin && audit > deletion && commit > audit);
  assert.deepEqual(app.calls[audit].params, ['{"memoryId":"9","sourceTaskId":"task-42","category":"learning"}']);
});

test("memory deletion rolls back if the audit event cannot be written", async t => {
  const app = await startServer(t, { failAudit: true });
  const response = await fetch(app.base + "/api/agent/memory/9", { method: "DELETE", headers: app.headers });
  assert.equal(response.status, 500);
  assert.ok(app.calls.some(call => call.sql === "ROLLBACK"));
  assert.ok(!app.calls.some(call => call.sql === "COMMIT"));
  assert.equal(app.isDeleted(), false);
});

test("missing memory is not audited as deleted", async t => {
  const app = await startServer(t, { hasMemory: false });
  const response = await fetch(app.base + "/api/agent/memory/9", { method: "DELETE", headers: app.headers });
  assert.equal(response.status, 404);
  assert.ok(app.calls.some(call => call.sql === "ROLLBACK"));
  assert.ok(!app.calls.some(call => call.sql.includes("INSERT INTO agent_audit")));
  assert.equal(app.isDeleted(), false);
});
