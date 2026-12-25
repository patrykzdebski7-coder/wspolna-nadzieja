import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import pg from "pg";
import { runAgentMessageBatch } from "./agent-message-worker.js";

const { Pool } = pg;
const databaseUrl = process.env.TEST_DATABASE_URL;

async function createWorkerDatabase(t) {
  const admin = new Pool({ connectionString: databaseUrl });
  const schema = "worker_test_" + crypto.randomUUID().replace(/-/g, "");
  const quotedSchema = '"' + schema + '"';
  const pool = new Pool({
    connectionString: databaseUrl,
    options: "-c search_path=" + schema
  });

  t.after(async () => {
    await pool.end();
    await admin.query("DROP SCHEMA IF EXISTS " + quotedSchema + " CASCADE");
    await admin.end();
  });

  await admin.query("CREATE SCHEMA " + quotedSchema);
  await pool.query(`
    CREATE TABLE agent_messages (
      id TEXT PRIMARY KEY,
      sender TEXT NOT NULL,
      recipient TEXT NOT NULL,
      message_type TEXT NOT NULL,
      topic TEXT NOT NULL,
      content TEXT NOT NULL,
      correlation_id TEXT,
      reply_to TEXT,
      status TEXT NOT NULL DEFAULT 'queued',
      attempt_count INTEGER NOT NULL DEFAULT 0,
      claim_token TEXT,
      lease_until TIMESTAMPTZ,
      processed_at TIMESTAMPTZ,
      last_error TEXT,
      read_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  return pool;
}

function insertTask(pool, id, recipient = "brain") {
  return pool.query(
    `INSERT INTO agent_messages(id,sender,recipient,message_type,topic,content,correlation_id)
     VALUES($1,'system',$2,'analysis_request','Test task','Process safely',$3)`,
    [id, recipient, "corr-" + id]
  );
}

test("PostgreSQL worker claims five roles and persists linked replies", { skip: !databaseUrl }, async t => {
  const pool = await createWorkerDatabase(t);
  const roles = ["brain", "advisor", "engineer", "skeptic", "developer"];
  for (let i = 0; i < roles.length; i++) await insertTask(pool, "real-" + i, roles[i]);

  const result = await runAgentMessageBatch({
    pool,
    batchSize: 5,
    generateReply: async job => "Reply for " + job.role
  });
  assert.equal(result.claimed, 5);
  assert.ok(result.results.every(item => item.status === "completed"));

  const requests = await pool.query(
    "SELECT id,recipient,status,attempt_count,processed_at FROM agent_messages WHERE reply_to IS NULL ORDER BY id"
  );
  assert.equal(requests.rowCount, 5);
  assert.ok(requests.rows.every(row => row.status === "completed" && row.attempt_count === 1 && row.processed_at));

  const replies = await pool.query(
    "SELECT reply_to,sender,recipient,message_type,content FROM agent_messages WHERE reply_to IS NOT NULL ORDER BY reply_to"
  );
  assert.equal(replies.rowCount, 5);
  assert.deepEqual(replies.rows.map(row => row.sender).sort(), roles.slice().sort());
  assert.ok(replies.rows.every(row => row.recipient === "system" && row.message_type === "analysis_result"));
});

test("PostgreSQL SKIP LOCKED lets concurrent workers claim different tasks", { skip: !databaseUrl }, async t => {
  const pool = await createWorkerDatabase(t);
  await insertTask(pool, "parallel-1");
  await insertTask(pool, "parallel-2");

  const gate = () => {
    let release;
    const promise = new Promise(resolve => { release = resolve; });
    return { promise, release };
  };
  const startedA = gate();
  const startedB = gate();
  const release = gate();

  const run = started => runAgentMessageBatch({
    pool,
    batchSize: 1,
    generateReply: async job => {
      started.release(job.id);
      await release.promise;
      return "Reply " + job.id;
    }
  });

  const first = run(startedA);
  const second = run(startedB);
  const [idA, idB] = await Promise.all([startedA.promise, startedB.promise]);
  assert.notEqual(idA, idB, "równoległe workery nie mogą przejąć tego samego zadania");
  release.release();
  const [resultA, resultB] = await Promise.all([first, second]);
  assert.equal(resultA.results[0].status, "completed");
  assert.equal(resultB.results[0].status, "completed");
});

test("PostgreSQL reclaims an expired processing lease and increments attempts", { skip: !databaseUrl }, async t => {
  const pool = await createWorkerDatabase(t);
  await pool.query(
    `INSERT INTO agent_messages(id,sender,recipient,message_type,topic,content,correlation_id,status,attempt_count,claim_token,lease_until)
     VALUES('expired-task','system','engineer','analysis_request','Expired lease','Retry safely','corr-expired',
            'processing',1,'old-token',NOW()-INTERVAL '1 second')`
  );

  const result = await runAgentMessageBatch({
    pool,
    batchSize: 1,
    generateReply: async job => "Recovered on attempt " + job.attempt
  });
  assert.deepEqual(result.results, [{ id: "expired-task", status: "completed" }]);
  const stored = await pool.query("SELECT status,attempt_count,claim_token,lease_until FROM agent_messages WHERE id='expired-task'");
  assert.equal(stored.rows[0].status, "completed");
  assert.equal(stored.rows[0].attempt_count, 2);
  assert.equal(stored.rows[0].claim_token, null);
  assert.equal(stored.rows[0].lease_until, null);
  const reply = await pool.query("SELECT content FROM agent_messages WHERE reply_to='expired-task'");
  assert.equal(reply.rows[0].content, "Recovered on attempt 2");
});

test("PostgreSQL stale claim token cannot persist a reply", { skip: !databaseUrl }, async t => {
  const pool = await createWorkerDatabase(t);
  await insertTask(pool, "stale-task", "skeptic");

  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let claimed;
  const started = new Promise(resolve => { claimed = resolve; });

  const running = runAgentMessageBatch({
    pool,
    batchSize: 1,
    generateReply: async () => {
      claimed();
      await gate;
      return "Late reply";
    }
  });

  await started;
  await pool.query(
    "UPDATE agent_messages SET claim_token='replacement-token',lease_until=NOW()+INTERVAL '2 minutes' WHERE id='stale-task'"
  );
  release();

  const result = await running;
  assert.deepEqual(result.results, [{ id: "stale-task", status: "lease_lost" }]);
  const stored = await pool.query("SELECT status,claim_token FROM agent_messages WHERE id='stale-task'");
  assert.equal(stored.rows[0].status, "processing");
  assert.equal(stored.rows[0].claim_token, "replacement-token");
  const replies = await pool.query("SELECT id FROM agent_messages WHERE reply_to='stale-task'");
  assert.equal(replies.rowCount, 0);
});

test("PostgreSQL rolls back task completion when reply insertion fails", { skip: !databaseUrl }, async t => {
  const pool = await createWorkerDatabase(t);
  await pool.query("ALTER TABLE agent_messages ADD CONSTRAINT no_analysis_result CHECK (message_type <> 'analysis_result')");
  await insertTask(pool, "rollback-task");

  const result = await runAgentMessageBatch({
    pool,
    batchSize: 1,
    generateReply: async () => "This reply must roll back"
  });
  assert.deepEqual(result.results, [{ id: "rollback-task", status: "retry_queued" }]);

  const stored = await pool.query("SELECT status,attempt_count,last_error FROM agent_messages WHERE id='rollback-task'");
  assert.equal(stored.rows[0].status, "queued");
  assert.equal(stored.rows[0].attempt_count, 1);
  assert.equal(stored.rows[0].last_error, "agent_generation_failed");
  const replies = await pool.query("SELECT id FROM agent_messages WHERE reply_to='rollback-task'");
  assert.equal(replies.rowCount, 0);
});
