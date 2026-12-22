import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { registerAgent } from "../agent.js";

test("agent memory exposes verification state and owner can verify or reject pending lessons", async t => {
  const previousToken = process.env.OWNER_ACCESS_TOKEN;
  process.env.OWNER_ACCESS_TOKEN = "test-owner-token";
  t.after(() => {
    if (previousToken === undefined) delete process.env.OWNER_ACCESS_TOKEN;
    else process.env.OWNER_ACCESS_TOKEN = previousToken;
  });

  const queries = [];
  let nextStatus = "pending_review";
  const query = async (sql, params = []) => {
      const statement = String(sql);
      queries.push({ sql: statement, params });
      if (statement.includes("SELECT id,category,content,verification_status,created_at FROM agent_memory")) {
        return { rows: [{ id: "7", category: "learning", content: "Lesson", verification_status: "pending_review" }], rowCount: 1 };
      }
      if (statement.includes("UPDATE agent_memory SET verification_status=")) {
        if (params[0] !== "7" || nextStatus !== "pending_review") return { rows: [], rowCount: 0 };
        nextStatus = params[1];
        return { rows: [{ id: params[0], verification_status: nextStatus }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
  };
  const pool = {
    query,
    connect: async () => ({ query, release() {} })
  };

  const app = express();
  app.use(express.json());
  registerAgent(app, {
    pool,
    isDbReady: () => true,
    askGroq: async () => "unused",
    model: "test-model"
  });
  const server = app.listen(0);
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise(resolve => server.once("listening", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const ownerHeaders = { "content-type": "application/json", "x-owner-token": "test-owner-token" };

  const denied = await fetch(base + "/api/agent/memory/7/verification", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status: "verified" })
  });
  assert.equal(denied.status, 401);

  const list = await fetch(base + "/api/agent/memory", { headers: ownerHeaders });
  assert.equal(list.status, 200);
  const memory = await list.json();
  assert.equal(memory.memories[0].verification_status, "pending_review");
  assert.match(queries.find(q => q.sql.includes("SELECT id,category,content,verification_status")).sql, /verification_status/);

  const invalid = await fetch(base + "/api/agent/memory/7/verification", {
    method: "POST", headers: ownerHeaders, body: JSON.stringify({ status: "approved" })
  });
  assert.equal(invalid.status, 400);

  const verified = await fetch(base + "/api/agent/memory/7/verification", {
    method: "POST", headers: ownerHeaders, body: JSON.stringify({ status: "verified" })
  });
  assert.equal(verified.status, 200);
  assert.deepEqual(await verified.json(), { id: "7", verificationStatus: "verified" });

  const duplicate = await fetch(base + "/api/agent/memory/7/verification", {
    method: "POST", headers: ownerHeaders, body: JSON.stringify({ status: "rejected" })
  });
  assert.equal(duplicate.status, 404);
  const updateIndex = queries.findIndex(q => q.sql.includes("UPDATE agent_memory SET verification_status="));
  const auditIndex = queries.findIndex(q => q.sql.includes("INSERT INTO agent_audit") && q.params[0] === "memory_verified");
  const commitIndex = queries.findIndex(q => q.sql === "COMMIT");
  assert.ok(queries.some(q => q.sql === "BEGIN"));
  assert.ok(updateIndex > 0 && auditIndex > updateIndex && commitIndex > auditIndex);
  assert.ok(queries.some(q => q.sql === "ROLLBACK"), "missing-row and duplicate decisions must roll back");
});
