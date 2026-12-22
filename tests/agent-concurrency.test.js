import test from "node:test";
import assert from "node:assert/strict";
import { resolveAgentConcurrency, runAgentTaskBatch } from "../agent-concurrency.js";

test("resolveAgentConcurrency stosuje bezpieczne granice 1–8", () => {
  assert.equal(resolveAgentConcurrency("3"), 3);
  assert.equal(resolveAgentConcurrency("99"), 8);
  assert.equal(resolveAgentConcurrency("0"), 1);
  assert.equal(resolveAgentConcurrency("-2"), 1);
  assert.equal(resolveAgentConcurrency("niepoprawne"), 3);
  assert.equal(resolveAgentConcurrency(undefined), 3);
});

test("runAgentTaskBatch uruchamia ograniczoną liczbę workerów równolegle", async () => {
  let active = 0;
  let peak = 0;
  let calls = 0;
  const result = await runAgentTaskBatch(async () => {
    const call = ++calls;
    active++;
    peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, 10));
    active--;
    return call <= 2;
  }, 3);
  assert.equal(calls, 3);
  assert.equal(peak, 3);
  assert.deepEqual(result, { workers: 3, claimed: 2 });
});

test("runAgentTaskBatch nie przekracza twardego limitu równoległości", async () => {
  let calls = 0;
  const result = await runAgentTaskBatch(async () => {
    calls++;
    return true;
  }, 100);
  assert.equal(calls, 8);
  assert.deepEqual(result, { workers: 8, claimed: 8 });
});

test("runAgentTaskBatch odrzuca nieprawidłowy worker", async () => {
  await assert.rejects(() => runAgentTaskBatch(null, 2), TypeError);
});

test("runAgentTaskBatch czeka na zakończenie pozostałych workerów po błędzie", async () => {
  let finished = 0;
  await assert.rejects(() => runAgentTaskBatch(async () => {
    await new Promise(resolve => setTimeout(resolve, 5));
    finished++;
    if (finished === 1) throw new Error("worker failed");
    return true;
  }, 3), /worker failed/);
  assert.equal(finished, 3);
});
