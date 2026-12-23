import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { Pool } from "pg";

const databaseUrl = process.env.TEST_DATABASE_URL;

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

test("chat sends only owner-verified project memory to the configured model context", {
  skip: !databaseUrl ? "TEST_DATABASE_URL is not configured" : false
}, async t => {
  const port = await freePort();
  const baseUrl = "http://127.0.0.1:" + port;
  const marker = "E2E_VERIFIED_MEMORY_MARKER_" + randomUUID().replaceAll("-", "");
  const excludedMarkers = [
    "E2E_PENDING_MEMORY_MARKER_" + randomUUID().replaceAll("-", ""),
    "E2E_UNVERIFIED_MEMORY_MARKER_" + randomUUID().replaceAll("-", ""),
    "E2E_REJECTED_MEMORY_MARKER_" + randomUUID().replaceAll("-", ""),
    "E2E_LEGACY_MEMORY_MARKER_" + randomUUID().replaceAll("-", "")
  ];
  const db = new Pool({ connectionString: databaseUrl, ssl: false });
  let memoryIds = [];
  const child = spawn(process.execPath, ["--import", resolve("tests/mock-groq-memory-fetch.js"), "server.js"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_URL: databaseUrl,
      DATABASE_SSL: "false",
      GROQ_API_KEY: "test-key-not-real",
      GROQ_MODEL: "openai/gpt-oss-20b"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let logs = "";
  child.stdout.on("data", chunk => { logs += chunk; });
  child.stderr.on("data", chunk => { logs += chunk; });

  t.after(async () => {
    if (memoryIds.length) await db.query("DELETE FROM agent_memory WHERE id = ANY($1::bigint[])", [memoryIds]).catch(() => {});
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
  const deadline = Date.now() + 15000;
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

  let memorySchemaReady = false;
  const schemaDeadline = Date.now() + 10000;
  while (Date.now() < schemaDeadline) {
    const schema = await db.query("SELECT to_regclass('public.agent_memory') AS table_name").catch(() => null);
    if (schema?.rows?.[0]?.table_name) {
      memorySchemaReady = true;
      break;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(memorySchemaReady, true, "agent_memory schema was not initialized: " + logs);

  const inserted = await db.query(
    `INSERT INTO agent_memory(source_task_id,category,content,verification_status)
     VALUES
       ($1,'learning',$2,'verified'),
       ($3,'learning',$4,'pending_review'),
       ($5,'learning',$6,'unverified'),
       ($7,'learning',$8,'rejected'),
       ($9,'learning',$10,NULL)
     RETURNING id`,
    [
      "e2e-memory-" + randomUUID(), "Zweryfikowana wskazówka: srebrny kompas pamięci. " + marker,
      "e2e-memory-" + randomUUID(), "Oczekująca wskazówka: srebrny kompas pamięci. " + excludedMarkers[0],
      "e2e-memory-" + randomUUID(), "Niezweryfikowana wskazówka: srebrny kompas pamięci. " + excludedMarkers[1],
      "e2e-memory-" + randomUUID(), "Odrzucona wskazówka: srebrny kompas pamięci. " + excludedMarkers[2],
      "e2e-memory-" + randomUUID(), "Stara wskazówka bez statusu: srebrny kompas pamięci. " + excludedMarkers[3]
    ]
  );
  memoryIds = inserted.rows.map(row => row.id);
  assert.equal(memoryIds.length, 5, "all test memory states should be inserted");

  const response = await fetch(baseUrl + "/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      role: "brain",
      message: "Przypomnij sobie srebrny kompas pamięci",
      conversationId: "e2e_memory_" + randomUUID().replaceAll("-", ""),
      history: [],
      mode: "quick"
    })
  });
  const result = await response.json();
  assert.equal(response.status, 200, JSON.stringify(result));
  assert.equal(result.database, true);
  assert.equal(result.answer, "MEMORY_CONTEXT_INCLUDED",
    "the verified memory marker must be present in the actual model request; server logs: " + logs);
});
