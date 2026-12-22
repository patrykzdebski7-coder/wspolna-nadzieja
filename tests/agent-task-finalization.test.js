import test from "node:test";
import assert from "node:assert/strict";
import { finalizeAgentTask, failAgentTask } from "../agent-task-finalization.js";

function fakePool({ leaseOwned = true, failOn = "" } = {}) {
  const calls = [];
  let released = 0;
  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (failOn && sql.includes(failOn)) throw new Error("simulated database failure");
      if (sql.startsWith("UPDATE agent_tasks")) return { rowCount: leaseOwned ? 1 : 0, rows: leaseOwned ? [{ id: "task-1" }] : [] };
      return { rowCount: 1, rows: [] };
    },
    release() { released += 1; }
  };
  return { pool: { connect: async () => client }, calls, released: () => released };
}

const task = { id: "task-1", kind: "learning", title: "Test", lease_token: "lease-1" };

test("completion and its memory, metrics and audit commit atomically under the active lease", async () => {
  const fake = fakePool();
  const result = await finalizeAgentTask({
    pool: fake.pool, task, reviewed: "{\"result\":\"ok\"}", research: null,
    startedAt: Date.now() - 10, promptChars: 120
  });
  assert.equal(result, true);
  assert.equal(fake.calls[0].sql, "BEGIN");
  assert.match(fake.calls[1].sql, /lease_token=\$3 RETURNING id/);
  assert.ok(fake.calls.some(call => call.sql.includes("INSERT INTO agent_memory")));
  assert.ok(fake.calls.some(call => call.sql.includes("INSERT INTO agent_task_metrics")));
  assert.ok(fake.calls.some(call => call.sql.includes("INSERT INTO agent_audit")));
  assert.equal(fake.calls.at(-1).sql, "COMMIT");
  assert.equal(fake.released(), 1);
});

test("late completion after lease loss is rolled back without writing side effects", async () => {
  const fake = fakePool({ leaseOwned: false });
  const result = await finalizeAgentTask({
    pool: fake.pool, task, reviewed: "late", research: null, startedAt: Date.now(), promptChars: 10
  });
  assert.equal(result, false);
  assert.deepEqual(fake.calls.map(call => call.sql), [
    "BEGIN",
    fake.calls[1].sql,
    "ROLLBACK"
  ]);
  assert.equal(fake.calls.some(call => call.sql.includes("INSERT INTO")), false);
  assert.equal(fake.released(), 1);
});

test("completion rolls back task status if a side effect fails", async () => {
  const fake = fakePool({ failOn: "INSERT INTO agent_memory" });
  await assert.rejects(() => finalizeAgentTask({
    pool: fake.pool, task, reviewed: "result", research: null, startedAt: Date.now(), promptChars: 10
  }), /simulated database failure/);
  assert.equal(fake.calls.at(-1).sql, "ROLLBACK");
  assert.equal(fake.released(), 1);
});

test("failure status, metrics and audit are committed atomically under the active lease", async () => {
  const fake = fakePool();
  const result = await failAgentTask({
    pool: fake.pool, task, error: new Error("model failed"), startedAt: Date.now() - 5, promptChars: 90
  });
  assert.equal(result, true);
  assert.match(fake.calls[1].sql, /status='failed'.*lease_token=\$3 RETURNING id/);
  assert.ok(fake.calls.some(call => call.sql.includes("INSERT INTO agent_task_metrics")));
  assert.ok(fake.calls.some(call => call.sql.includes("INSERT INTO agent_audit")));
  assert.equal(fake.calls.at(-1).sql, "COMMIT");
  assert.equal(fake.released(), 1);
});

test("failure from a stale worker does not overwrite recovered task state", async () => {
  const fake = fakePool({ leaseOwned: false });
  const result = await failAgentTask({
    pool: fake.pool, task, error: new Error("late failure"), startedAt: Date.now(), promptChars: 0
  });
  assert.equal(result, false);
  assert.equal(fake.calls.some(call => call.sql.includes("INSERT INTO")), false);
  assert.equal(fake.calls.at(-1).sql, "ROLLBACK");
});
