import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { randomUUID } from "node:crypto";
import { finalizeAgentTask, failAgentTask } from "../agent-task-finalization.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

test("agent task finalization is atomic and fenced in real PostgreSQL", {
  skip: !databaseUrl ? "TEST_DATABASE_URL is not configured" : false
}, async () => {
  const admin = new pg.Pool({ connectionString: databaseUrl, max: 1 });
  const schema = "agent_task_e2e_" + randomUUID().replaceAll("-", "");
  let pool;
  try {
    await admin.query("CREATE SCHEMA " + schema);
    pool = new pg.Pool({
      connectionString: databaseUrl,
      max: 2,
      options: "-c search_path=" + schema
    });
    await pool.query(`
      CREATE TABLE agent_tasks (
        id TEXT PRIMARY KEY, status TEXT NOT NULL, result TEXT, error TEXT,
        completed_at TIMESTAMPTZ, updated_at TIMESTAMPTZ, lease_token TEXT
      );
      CREATE TABLE agent_memory (
        id BIGSERIAL PRIMARY KEY, source_task_id TEXT, category TEXT,
        content TEXT, verification_status TEXT
      );
      CREATE TABLE agent_task_metrics (
        id BIGSERIAL PRIMARY KEY, task_id TEXT, outcome TEXT,
        duration_ms INTEGER, prompt_chars INTEGER, output_chars INTEGER,
        advisor_review_status TEXT
      );
      CREATE TABLE agent_audit (
        id BIGSERIAL PRIMARY KEY, event TEXT, task_id TEXT, details JSONB
      );
      CREATE TABLE agent_world_events (
        id BIGSERIAL PRIMARY KEY, event_type TEXT NOT NULL, actor TEXT NOT NULL,
        title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', source_id TEXT,
        state TEXT NOT NULL DEFAULT 'recorded',
        details JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await pool.query(
      "INSERT INTO agent_tasks(id,status,lease_token) VALUES('task-success','running','lease-current')"
    );
    const completed = await finalizeAgentTask({
      pool,
      task: { id: "task-success", kind: "learning", title: "Test", lease_token: "lease-current" },
      reviewed: "Zweryfikowany technicznie wynik testowy",
      research: null,
      startedAt: Date.now() - 12,
      promptChars: 120
    });
    assert.equal(completed, true);
    const successTask = await pool.query("SELECT status,lease_token FROM agent_tasks WHERE id='task-success'");
    assert.deepEqual(successTask.rows[0], { status: "completed", lease_token: null });
    const memory = await pool.query("SELECT category,content,verification_status FROM agent_memory WHERE source_task_id='task-success'");
    assert.deepEqual(memory.rows, [{
      category: "learning",
      content: "Zweryfikowany technicznie wynik testowy",
      verification_status: "pending_review"
    }]);
    assert.equal((await pool.query("SELECT count(*)::int AS count FROM agent_task_metrics WHERE task_id='task-success'")).rows[0].count, 1);
    assert.equal((await pool.query("SELECT count(*)::int AS count FROM agent_audit WHERE task_id='task-success' AND event='task_completed'")).rows[0].count, 1);
    assert.equal((await pool.query("SELECT count(*)::int AS count FROM agent_world_events WHERE source_id='task-success' AND event_type='task_completed'")).rows[0].count, 1);

    await pool.query(
      "INSERT INTO agent_tasks(id,status,lease_token) VALUES('task-stale','running','lease-new')"
    );
    const stale = await finalizeAgentTask({
      pool,
      task: { id: "task-stale", kind: "learning", title: "Stale", lease_token: "lease-old" },
      reviewed: "Spóźniony wynik",
      research: null,
      startedAt: Date.now(),
      promptChars: 10
    });
    assert.equal(stale, false);
    assert.equal((await pool.query("SELECT status,lease_token FROM agent_tasks WHERE id='task-stale'")).rows[0].status, "running");
    assert.equal((await pool.query("SELECT count(*)::int AS count FROM agent_memory WHERE source_task_id='task-stale'")).rows[0].count, 0);
    assert.equal((await pool.query("SELECT count(*)::int AS count FROM agent_task_metrics WHERE task_id='task-stale'")).rows[0].count, 0);

    await pool.query(`
      CREATE FUNCTION reject_task_three_audit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.task_id = 'task-rollback' THEN
          RAISE EXCEPTION 'simulated audit write failure';
        END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER reject_task_three_audit BEFORE INSERT ON agent_audit
      FOR EACH ROW EXECUTE FUNCTION reject_task_three_audit();
    `);
    await pool.query(
      "INSERT INTO agent_tasks(id,status,lease_token) VALUES('task-rollback','running','lease-rollback')"
    );
    await assert.rejects(() => finalizeAgentTask({
      pool,
      task: { id: "task-rollback", kind: "learning", title: "Rollback", lease_token: "lease-rollback" },
      reviewed: "Nie może pozostać zapisany",
      research: null,
      startedAt: Date.now(),
      promptChars: 15
    }), /simulated audit write failure/);
    assert.equal((await pool.query("SELECT status,lease_token FROM agent_tasks WHERE id='task-rollback'")).rows[0].status, "running");
    assert.equal((await pool.query("SELECT count(*)::int AS count FROM agent_memory WHERE source_task_id='task-rollback'")).rows[0].count, 0);
    assert.equal((await pool.query("SELECT count(*)::int AS count FROM agent_task_metrics WHERE task_id='task-rollback'")).rows[0].count, 0);

    await pool.query("DROP TRIGGER reject_task_three_audit ON agent_audit");
    await pool.query("DROP FUNCTION reject_task_three_audit()");
    await pool.query(
      "INSERT INTO agent_tasks(id,status,lease_token) VALUES('task-failure','running','lease-failure')"
    );
    const failed = await failAgentTask({
      pool,
      task: { id: "task-failure", lease_token: "lease-failure" },
      error: new Error("kontrolowany błąd modelu"),
      startedAt: Date.now() - 4,
      promptChars: 90
    });
    assert.equal(failed, true);
    assert.equal((await pool.query("SELECT status,lease_token FROM agent_tasks WHERE id='task-failure'")).rows[0].status, "failed");
    assert.equal((await pool.query("SELECT count(*)::int AS count FROM agent_task_metrics WHERE task_id='task-failure' AND outcome='failed'")).rows[0].count, 1);
    assert.equal((await pool.query("SELECT count(*)::int AS count FROM agent_audit WHERE task_id='task-failure' AND event='task_failed'")).rows[0].count, 1);
  } finally {
    if (pool) await pool.end();
    await admin.query("DROP SCHEMA IF EXISTS " + schema + " CASCADE").catch(() => {});
    await admin.end();
  }
});
