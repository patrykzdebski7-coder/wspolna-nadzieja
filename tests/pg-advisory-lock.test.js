import test from "node:test";
import assert from "node:assert/strict";
import { withPgAdvisoryLock } from "../pg-advisory-lock.js";

function createPool({ locked = true, failWork = false, failUnlock = false } = {}) {
  const calls = [];
  let released = 0;
  const client = {
    query: async (sql, params) => {
      calls.push({ sql, params });
      if (sql.includes("pg_try_advisory_lock")) return { rows: [{ locked }] };
      if (sql.includes("pg_advisory_unlock") && failUnlock) throw new Error("unlock failed");
      return { rows: [] };
    },
    release: () => { released += 1; }
  };
  return { pool: { connect: async () => client }, calls, released: () => released };
}

test("runs protected work once and releases the session lock and connection", async () => {
  const state = createPool();
  const result = await withPgAdvisoryLock(state.pool, 731202614, async client => {
    assert.ok(client);
    return "review completed";
  });
  assert.deepEqual(result, { acquired: true, value: "review completed" });
  assert.equal(state.calls.length, 2);
  assert.match(state.calls[0].sql, /pg_try_advisory_lock/);
  assert.match(state.calls[1].sql, /pg_advisory_unlock/);
  assert.equal(state.released(), 1);
});

test("skips work when another worker owns the lock", async () => {
  const state = createPool({ locked: false });
  let called = false;
  const result = await withPgAdvisoryLock(state.pool, 731202614, async () => { called = true; });
  assert.deepEqual(result, { acquired: false, value: undefined });
  assert.equal(called, false);
  assert.equal(state.calls.length, 1);
  assert.equal(state.released(), 1);
});

test("releases the lock and connection when protected work fails", async () => {
  const state = createPool();
  await assert.rejects(
    withPgAdvisoryLock(state.pool, 731202614, async () => { throw new Error("review failed"); }),
    /review failed/
  );
  assert.equal(state.calls.length, 2);
  assert.match(state.calls[1].sql, /pg_advisory_unlock/);
  assert.equal(state.released(), 1);
});

test("always releases the connection even when advisory unlock fails", async () => {
  const state = createPool({ failUnlock: true });
  const result = await withPgAdvisoryLock(state.pool, 731202614, async () => "ok");
  assert.deepEqual(result, { acquired: true, value: "ok" });
  assert.equal(state.released(), 1);
});

test("rejects invalid lock keys before acquiring a connection", async () => {
  let connected = false;
  await assert.rejects(
    withPgAdvisoryLock({ connect: async () => { connected = true; } }, "not-a-number", async () => {}),
    /Nieprawidłowy klucz/
  );
  assert.equal(connected, false);
});
