import test from "node:test";
import assert from "node:assert/strict";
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
