import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import pg from "pg";

const databaseUrl = process.env.TEST_DATABASE_URL;

test("agent PostgreSQL schema applies cleanly and is idempotent", {
  skip: !databaseUrl ? "TEST_DATABASE_URL is not configured" : false
}, async () => {
  const source = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  const match = source.match(/async function ensureSchema\(\)\s*\{[\s\S]*?await pool\.query\(\s*`([\s\S]*?)`\s*\);/);
  assert.ok(match, "could not locate the SQL used by ensureSchema()");
  const sql = match[1];
  assert.match(sql, /DO \$\$\s+BEGIN[\s\S]*?END \$\$;/);
  assert.doesNotMatch(sql, /DO \$\s+BEGIN|END \$;/);
  assert.doesNotMatch(sql, /\$\{/);

  const pool = new pg.Pool({ connectionString: databaseUrl, max: 1 });
  const client = await pool.connect();
  try {
    await client.query("DROP SCHEMA IF EXISTS agent_schema_test CASCADE");
    await client.query("CREATE SCHEMA agent_schema_test");
    await client.query("SET search_path TO agent_schema_test");
    await client.query(sql);
    // A second run catches non-idempotent ALTER/CREATE/seed operations.
    await client.query(sql);

    const tables = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema='agent_schema_test'"
    );
    const names = new Set(tables.rows.map(row => row.table_name));
    for (const name of ["agent_tasks", "agent_memory", "agent_settings", "agent_messages", "agent_council_runs", "agent_audit", "agent_code_proposals", "agent_knowledge_claims", "agent_knowledge_events"]) {
      assert.ok(names.has(name), `missing table: ${name}`);
    }

    const usageColumn = await client.query(
      "SELECT 1 FROM information_schema.columns WHERE table_schema='agent_schema_test' AND table_name='agent_council_runs' AND column_name='model_usage'"
    );
    assert.equal(usageColumn.rowCount, 1, "model usage history column was not created");

    const constraint = await client.query(
      "SELECT 1 FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='agent_schema_test' AND t.relname='agent_memory' AND c.conname='agent_memory_verification_status_check'"
    );
    assert.equal(constraint.rowCount, 1, "verification status constraint was not created");

    const knowledgeConstraint = await client.query(
      "SELECT 1 FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='agent_schema_test' AND t.relname='agent_knowledge_claims' AND c.contype='c'"
    );
    assert.ok(knowledgeConstraint.rowCount >= 2, "knowledge status and confidence constraints were not created");

    const messageTypeConstraint = await client.query(
      "SELECT pg_get_constraintdef(c.oid) AS definition FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='agent_schema_test' AND t.relname='agent_messages' AND c.conname='agent_messages_message_type_check'"
    );
    assert.equal(messageTypeConstraint.rowCount, 1, "agent message type constraint must exist");
    assert.match(messageTypeConstraint.rows[0].definition, /learning_revision/);

    const replyToColumn = await client.query(
      "SELECT 1 FROM information_schema.columns WHERE table_schema='agent_schema_test' AND table_name='agent_messages' AND column_name='reply_to'"
    );
    assert.equal(replyToColumn.rowCount, 1, "agent messages must persist threaded reply references");

    const eventForeignKey = await client.query(
      "SELECT 1 FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='agent_schema_test' AND t.relname='agent_knowledge_events' AND c.contype='f'"
    );
    assert.equal(eventForeignKey.rowCount, 1, "knowledge event history must reference its claim");

    const seed = await client.query("SELECT id FROM agent_tasks WHERE id='learning-programming-foundation'");
    assert.equal(seed.rowCount, 1, "initial learning task was not seeded");
  } finally {
    await client.query("SET search_path TO public").catch(() => {});
    await client.query("DROP SCHEMA IF EXISTS agent_schema_test CASCADE").catch(() => {});
    client.release();
    await pool.end();
  }
});
