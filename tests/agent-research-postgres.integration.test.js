import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { resolve } from "node:path";

const databaseUrl = process.env.TEST_DATABASE_URL;

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

test("public research persists one correlation ID across response, memory and audit in PostgreSQL", {
  skip: !databaseUrl ? "TEST_DATABASE_URL is not configured" : false
}, async t => {
  const port = await freePort();
  const baseUrl = "http://127.0.0.1:" + port;
  const ownerToken = "e2e-research-owner-" + randomUUID();
  const query = "correlation provenance integration";
  const db = new Pool({ connectionString: databaseUrl, ssl: false });
  let correlationId = null;
  let memoryId = null;
  const child = spawn(process.execPath, ["--import", resolve("tests/mock-research-fetch.js"), "server.js"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_URL: databaseUrl,
      DATABASE_SSL: "false",
      OWNER_ACCESS_TOKEN: ownerToken,
      GROQ_API_KEY: "test-key-not-real",
      GROQ_MODEL: "openai/gpt-oss-20b"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let logs = "";
  child.stdout.on("data", chunk => { logs += chunk; });
  child.stderr.on("data", chunk => { logs += chunk; });

  t.after(async () => {
    if (correlationId) {
      await db.query("DELETE FROM agent_audit WHERE details->>'correlationId'=$1", [correlationId]).catch(() => {});
      await db.query("DELETE FROM agent_memory WHERE source_task_id=$1 AND category='research'", [correlationId]).catch(() => {});
    }
    await db.end();
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await new Promise(resolve => {
        const timeout = setTimeout(resolve, 3000);
        child.once("exit", () => { clearTimeout(timeout); resolve(); });
      });
    }
  });

  let ready = false;
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error("Server exited before ready: " + logs);
    try {
      const response = await fetch(baseUrl + "/api/status");
      const status = await response.json();
      if (response.ok && status.databaseReady === true) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  assert.equal(ready, true, "server did not become ready with PostgreSQL: " + logs);

  const headers = { "content-type": "application/json", "x-owner-token": ownerToken };
  const schemaReady = await fetch(baseUrl + "/api/agent/memory", { headers });
  assert.equal(schemaReady.status, 200, await schemaReady.text());

  const response = await fetch(baseUrl + "/api/agent/research", {
    method: "POST",
    headers,
    body: JSON.stringify({ query })
  });
  const report = await response.json();
  assert.equal(response.status, 200, JSON.stringify(report));
  assert.equal(report.savedToMemory, true);
  assert.match(report.correlationId, /^[0-9a-f-]{36}$/i);
  assert.equal(report.query, query);
  assert.ok(report.sourceCount >= 5, "the six mocked public sources should return valid results");
  assert.equal(report.failures.length, 0);
  correlationId = report.correlationId;

  const memories = await db.query(
    "SELECT id,source_task_id,category,content FROM agent_memory WHERE source_task_id=$1 AND category='research'",
    [correlationId]
  );
  assert.equal(memories.rowCount, 1, "one research memory record must be saved");
  memoryId = String(memories.rows[0].id);
  assert.equal(memories.rows[0].source_task_id, correlationId);
  const memory = JSON.parse(memories.rows[0].content);
  assert.equal(memory.correlationId, correlationId);
  assert.equal(memory.query, query);
  assert.equal(memory.sources.length, report.sourceCount);
  assert.ok(memory.sources.every(source => source.url.startsWith("https://")));

  const audits = await db.query(
    "SELECT event,details FROM agent_audit WHERE details->>'correlationId'=$1",
    [correlationId]
  );
  assert.equal(audits.rowCount, 1);
  assert.equal(audits.rows[0].event, "public_research_completed");
  assert.equal(audits.rows[0].details.correlationId, correlationId);
  assert.equal(audits.rows[0].details.sourceCount, report.sourceCount);

  const memoryAgain = await db.query("SELECT id FROM agent_memory WHERE id=$1", [memoryId]);
  assert.equal(memoryAgain.rowCount, 1, "the memory row must remain persisted until test cleanup");
});
