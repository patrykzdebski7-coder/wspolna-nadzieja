import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recoverStaleAgentTasks } from "../agent-task-recovery.js";

test("marks only expired running tasks as failed and audits each recovery", async () => {
  const calls = [];
  const pool = {
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [{ id: "task-1", title: "Analiza przerwana" }] };
    }
  };
  const audits = [];
  const recovered = await recoverStaleAgentTasks({
    pool,
    staleAfterMinutes: 20,
    audit: async (...args) => audits.push(args)
  });
  assert.equal(recovered.length, 1);
  assert.deepEqual(calls[0].params, [20]);
  assert.match(calls[0].sql, /WHERE status='running'/);
  assert.match(calls[0].sql, /updated_at < NOW\(\)/);
  assert.deepEqual(audits, [[
    "task_recovered_after_worker_loss",
    "task-1",
    { title: "Analiza przerwana", staleAfterMinutes: 20, action: "marked_failed_no_automatic_retry" }
  ]]);
});

test("rejects unsafe recovery intervals", async () => {
  await assert.rejects(
    () => recoverStaleAgentTasks({ pool: { query: async () => ({ rows: [] }) }, staleAfterMinutes: 0 }),
    RangeError
  );
});

test("audit failure does not interrupt recovery of remaining stale tasks", async () => {
  const audited = [];
  const pool = {
    query: async () => ({
      rows: [
        { id: "task-1", title: "Pierwsze zadanie" },
        { id: "task-2", title: "Drugie zadanie" }
      ]
    })
  };
  const recovered = await recoverStaleAgentTasks({
    pool,
    audit: async (_event, id) => {
      audited.push(id);
      if (id === "task-1") throw new Error("audit database unavailable");
    }
  });
  assert.deepEqual(recovered.map(task => task.id), ["task-1", "task-2"]);
  assert.deepEqual(audited, ["task-1", "task-2"]);
});


test("agent worker renews the lease while a task is actively running", () => {
  const source = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  assert.match(source, /const heartbeat = setInterval\(\(\) =>/);
  assert.match(source, /UPDATE agent_tasks SET updated_at=NOW\(\) WHERE id=\$1 AND status='running' AND lease_token=\$2/);
  assert.match(source, /clearInterval\(heartbeat\)/);
});


test("agent task completion and failure are fenced by the running lease", () => {
  const source = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  const finalization = readFileSync(new URL("../agent-task-finalization.js", import.meta.url), "utf8");
  assert.match(finalization, /status='completed',[\\s\\S]*?WHERE id=\\$1 AND status='running' AND lease_token=\\$3 RETURNING id/);
  assert.match(finalization, /status='failed',[\\s\\S]*?WHERE id=\\$1 AND status='running' AND lease_token=\\$3 RETURNING id/);
  assert.match(source, /task_result_discarded_after_lease_loss/);
  assert.match(source, /task_failure_ignored_after_lease_loss/);
});

test("stale task recovery clears the previous worker lease token", () => {
  const source = readFileSync(new URL("../agent-task-recovery.js", import.meta.url), "utf8");
  assert.match(source, /SET status='failed',[\s\S]*?lease_token=NULL/);
});
