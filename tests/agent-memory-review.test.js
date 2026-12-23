import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { readFile } from "node:fs/promises";
import { registerAgent } from "../agent.js";

test("agent memory exposes verification state and owner can verify or reject pending lessons", async t => {
  const previousToken = process.env.OWNER_ACCESS_TOKEN;
  process.env.OWNER_ACCESS_TOKEN = "test-owner-token";
  t.after(() => {
    if (previousToken === undefined) delete process.env.OWNER_ACCESS_TOKEN;
    else process.env.OWNER_ACCESS_TOKEN = previousToken;
  });

  const queries = [];
  const memoryStatuses = new Map([["7", "pending_review"], ["8", "pending_review"]]);
  let transactionSnapshot = null;
  let failAudit = false;
  const query = async (sql, params = []) => {
      if (sql === "BEGIN") transactionSnapshot = new Map(memoryStatuses);
      if (sql === "ROLLBACK" && transactionSnapshot) {
        memoryStatuses.clear();
        for (const [id, status] of transactionSnapshot) memoryStatuses.set(id, status);
      }
      if (sql.includes("INSERT INTO agent_audit") && failAudit) throw new Error("audit unavailable");
      const statement = String(sql);
      queries.push({ sql: statement, params });
      if (statement.includes("SELECT id,category,content,source_task_id,verification_status,created_at FROM agent_memory")) {
        return { rows: [{ id: "7", category: "learning", content: "Lesson", source_task_id: "task-42", verification_status: "pending_review", created_at: "2026-12-23T05:00:00.000Z" }], rowCount: 1 };
      }
      if (statement.includes("UPDATE agent_memory SET verification_status=")) {
        const current = memoryStatuses.get(params[0]);
        if (!current || !["pending_review", "unverified"].includes(current)) return { rows: [], rowCount: 0 };
        memoryStatuses.set(params[0], params[1]);
        return { rows: [{ id: params[0], verification_status: params[1], source_task_id: "task-42", category: "learning" }], rowCount: 1 };
      }
      if (sql === "COMMIT") transactionSnapshot = null;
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
  assert.equal(memory.memories[0].source_task_id, "task-42");
  assert.equal(memory.memories[0].created_at, "2026-12-23T05:00:00.000Z");
  assert.ok(queries.some(q => q.sql.includes("SELECT id,category,content") && q.sql.includes("source_task_id")), "memory API query must include provenance");
  assert.ok(queries.some(q => q.sql.includes("SELECT id,category,content,source_task_id,verification_status") && q.sql.includes("created_at")), "memory API query must include verification and timestamp");

  const invalid = await fetch(base + "/api/agent/memory/7/verification", {
    method: "POST", headers: ownerHeaders, body: JSON.stringify({ status: "approved" })
  });
  assert.equal(invalid.status, 400);

  const verified = await fetch(base + "/api/agent/memory/7/verification", {
    method: "POST", headers: ownerHeaders, body: JSON.stringify({ status: "verified" })
  });
  assert.equal(verified.status, 200);
  assert.deepEqual(await verified.json(), { id: "7", verificationStatus: "verified" });
  const verificationAudit = queries.find(q => q.sql.includes("INSERT INTO agent_audit") && q.params[0] === "memory_verified");
  assert.deepEqual(JSON.parse(verificationAudit.params[1]), { memoryId: "7", sourceTaskId: "task-42", category: "learning", verificationStatus: "verified" });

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

  failAudit = true;
  const auditFailure = await fetch(base + "/api/agent/memory/8/verification", {
    method: "POST", headers: ownerHeaders, body: JSON.stringify({ status: "verified" })
  });
  assert.equal(auditFailure.status, 500);
  assert.equal(memoryStatuses.get("8"), "pending_review", "audit failure must roll back the verification update");
  assert.ok(queries.some(q => q.sql === "ROLLBACK"), "audit failure must roll back the transaction");
});


test("owner memory panel displays verification state and exposes explicit verify/reject actions", async () => {
  const ui = await readFile(new URL("../public/agent-ui.js", import.meta.url), "utf8");
  assert.match(ui, /pending_review: "Oczekuje na Twoją ocenę"/);
  assert.match(ui, /Zatwierdź do pamięci Mózgu/);
  assert.match(ui, /Odrzuć wniosek/);
  assert.match(ui, /Pochodzenie:/);
  assert.match(ui, /JSON\.parse\(String\(item\.content\|\|""\)\)/);
  assert.match(ui, /structured\.learned\|\|structured\.summary/);
  assert.match(ui, /Rola: /);
  assert.match(ui, /Temat: /);
  assert.match(ui, /source_task_id/);
  assert.match(ui, /toLocaleString\("pl-PL"\)/);
  assert.match(ui, /\/memory\/"\+encodeURIComponent\(item\.id\)\+"\/verification/);
  assert.match(ui, /JSON\.stringify\(\{status:"verified"\}\)/);
  assert.match(ui, /JSON\.stringify\(\{status:"rejected"\}\)/);
  assert.doesNotMatch(ui, /innerHTML/);
});
