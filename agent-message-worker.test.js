import test from "node:test";
import assert from "node:assert/strict";
import { runAgentMessageBatch, AGENT_MESSAGE_ROLES } from "./agent-message-worker.js";

function fakePool(rows = [], completionRowCount = 1) {
  const calls = [];
  return {
    calls,
    async query(sql, params = []) {
      const statement = String(sql);
      calls.push({ sql: statement, params });
      if (statement.includes("WITH candidates AS")) return { rows, rowCount: rows.length };
      if (statement.includes("WITH completed AS")) {
        return {
          rows: completionRowCount ? [{ id: "reply-" + params[2] }] : [],
          rowCount: completionRowCount
        };
      }
      return { rows: [], rowCount: 1 };
    }
  };
}

test("worker processes all five supported roles and writes replies only after token-guarded completion", async () => {
  const rows = AGENT_MESSAGE_ROLES.map((recipient, index) => ({
    id: "job-" + index, recipient, topic: "Review", content: "Assess this safely.",
    correlation_id: "conversation-" + index, attempt_count: 1
  }));
  const pool = fakePool(rows);
  const seen = [];
  const result = await runAgentMessageBatch({
    pool, batchSize: 5,
    generateReply: async job => { seen.push(job); return "Reply from " + job.role; }
  });
  assert.equal(result.claimed, 5);
  assert.deepEqual(seen.map(job => job.role), AGENT_MESSAGE_ROLES);
  assert.ok(result.results.every(item => item.status === "completed"));

  const claim = pool.calls.find(call => call.sql.includes("WITH candidates AS"));
  assert.match(claim.sql, /FOR UPDATE SKIP LOCKED/);
  assert.deepEqual(claim.params[0], AGENT_MESSAGE_ROLES);

  const saves = pool.calls.filter(call => call.sql.includes("WITH completed AS"));
  assert.equal(saves.length, 5);
  for (let i = 0; i < saves.length; i++) {
    assert.equal(saves[i].params[1], "Reply from " + AGENT_MESSAGE_ROLES[i]);
    assert.equal(saves[i].params[2], "job-" + i);
    assert.match(saves[i].sql, /WHERE id = \$3 AND status = 'processing' AND claim_token = \$4/);
    assert.match(saves[i].sql, /RETURNING id, recipient, topic, correlation_id[\s\S]*INSERT INTO agent_messages[\s\S]*FROM completed/);
  }
});

test("worker retries provider errors and permanently fails after configured attempts", async () => {
  const row = { id: "job-fail", recipient: "brain", topic: "T", content: "C", correlation_id: "c", attempt_count: 3 };
  const pool = fakePool([row]);
  const result = await runAgentMessageBatch({
    pool, maxAttempts: 3,
    generateReply: async () => { throw new Error("provider unavailable"); }
  });
  assert.deepEqual(result.results, [{ id: "job-fail", status: "failed" }]);
  const failure = pool.calls.find(call => call.sql.includes("SET status = CASE"));
  assert.ok(failure);
  assert.match(failure.sql, /attempt_count >= \$3 THEN 'failed' ELSE 'queued'/);
  assert.equal(failure.params[0], "job-fail");
  assert.equal(failure.params[2], 3);
  assert.equal(failure.params[3], "agent_generation_failed");
  assert.doesNotMatch(failure.params[3], /provider unavailable/);
});

test("worker does not persist empty replies and bounds input sizes", async () => {
  const pool = fakePool([{ id: "job-empty", recipient: "developer", topic: "x".repeat(500), content: "y".repeat(9000), correlation_id: null, attempt_count: 1 }]);
  let input;
  const result = await runAgentMessageBatch({
    pool,
    generateReply: async job => { input = job; return "   "; }
  });
  assert.equal(input.topic.length, 300);
  assert.equal(input.content.length, 5000);
  assert.deepEqual(result.results, [{ id: "job-empty", status: "retry_queued" }]);
  assert.equal(pool.calls.filter(call => call.sql.includes("WITH completed AS")).length, 0);
});

test("worker clamps batch and retry bounds and ignores unsupported roles", async () => {
  const pool = fakePool([{ id: "bad", recipient: "owner", topic: "T", content: "C", attempt_count: 1 }]);
  const result = await runAgentMessageBatch({ pool, batchSize: 99, maxAttempts: 99, generateReply: async () => "unused" });
  assert.equal(result.claimed, 1);
  assert.deepEqual(result.results, [{ id: "bad", status: "ignored_invalid_role" }]);
  const claim = pool.calls.find(call => call.sql.includes("WITH candidates AS"));
  assert.ok(claim);
  assert.equal(claim.params[1], 5);
  assert.equal(claim.params[4], 5);
});

test("worker never writes a reply after losing its claim lease", async () => {
  const row = { id: "job-stale", recipient: "skeptic", topic: "T", content: "C", correlation_id: "c", attempt_count: 2 };
  const pool = fakePool([row], 0);
  const result = await runAgentMessageBatch({
    pool,
    generateReply: async () => "Late reply."
  });
  assert.deepEqual(result.results, [{ id: "job-stale", status: "lease_lost" }]);
  const completion = pool.calls.find(call => call.sql.includes("WITH completed AS"));
  assert.ok(completion);
  assert.match(completion.sql, /WHERE id = \$3 AND status = 'processing' AND claim_token = \$4/);
  assert.match(completion.sql, /FROM completed/);
  assert.equal(completion.params[2], "job-stale");
});
