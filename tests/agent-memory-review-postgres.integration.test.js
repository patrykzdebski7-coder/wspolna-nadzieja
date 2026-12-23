import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { loadProjectMemoryRows } from "../project-memory.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

test("PostgreSQL memory review lifecycle persists verification, rejection and audit provenance", {
  skip: !databaseUrl ? "TEST_DATABASE_URL is not configured" : false
}, async t => {
  const port = await freePort();
  const baseUrl = "http://127.0.0.1:" + port;
  const ownerToken = "e2e-owner-" + randomUUID();
  const sourceTaskId = "e2e-review-" + randomUUID();
  const verifiedMarker = "E2E_REVIEW_VERIFIED_" + randomUUID().replaceAll("-", "");
  const rejectedMarker = "E2E_REVIEW_REJECTED_" + randomUUID().replaceAll("-", "");
  const db = new Pool({ connectionString: databaseUrl, ssl: false });
  let memoryIds = [];
  const child = spawn(process.execPath, ["server.js"], {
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
    if (memoryIds.length) {
      await db.query("DELETE FROM agent_audit WHERE details->>'memoryId' = ANY($1)", [memoryIds]).catch(() => {});
      await db.query("DELETE FROM agent_memory WHERE id = ANY($1)", [memoryIds]).catch(() => {});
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
  // /api/agent middleware initializes the agent-specific schema; /api/status only confirms server DB connectivity.
  const initialMemory = await fetch(baseUrl + "/api/agent/memory", { headers });
  assert.equal(initialMemory.status, 200, await initialMemory.text());

  const inserted = await db.query(
    `INSERT INTO agent_memory(source_task_id,category,content,verification_status)
     VALUES($1,'learning',$2,'pending_review'),($1,'learning',$3,'pending_review')
     RETURNING id,content`,
    [sourceTaskId, "Wiedza do zatwierdzenia " + verifiedMarker, "Wiedza do odrzucenia " + rejectedMarker]
  );
  const verifiedId = String(inserted.rows.find(row => row.content.includes(verifiedMarker))?.id || "");
  const rejectedId = String(inserted.rows.find(row => row.content.includes(rejectedMarker))?.id || "");
  memoryIds = [verifiedId, rejectedId].filter(Boolean);
  assert.equal(memoryIds.length, 2);
  const verify = await fetch(baseUrl + "/api/agent/memory/" + memoryIds[0] + "/verification", {
    method: "POST", headers, body: JSON.stringify({ status: "verified" })
  });
  const verifyBody = await verify.json();
  assert.equal(verify.status, 200, JSON.stringify(verifyBody));
  assert.deepEqual(verifyBody, { id: memoryIds[0], verificationStatus: "verified" });

  const reject = await fetch(baseUrl + "/api/agent/memory/" + memoryIds[1] + "/verification", {
    method: "POST", headers, body: JSON.stringify({ status: "rejected" })
  });
  const rejectBody = await reject.json();
  assert.equal(reject.status, 200, JSON.stringify(rejectBody));
  assert.deepEqual(rejectBody, { id: memoryIds[1], verificationStatus: "rejected" });

  const persisted = await db.query(
    "SELECT id,verification_status,source_task_id FROM agent_memory WHERE id = ANY($1)",
    [memoryIds]
  );
  assert.equal(persisted.rowCount, 2);
  assert.deepEqual(
    Object.fromEntries(persisted.rows.map(row => [String(row.id), row.verification_status])),
    { [memoryIds[0]]: "verified", [memoryIds[1]]: "rejected" }
  );
  assert.ok(persisted.rows.every(row => row.source_task_id === sourceTaskId));

  const audit = await db.query(
    "SELECT event,details FROM agent_audit WHERE details->>'memoryId' = ANY($1) ORDER BY created_at ASC,id ASC",
    [memoryIds]
  );
  assert.equal(audit.rowCount, 2);
  assert.deepEqual(audit.rows.map(row => row.event).sort(), ["memory_rejected", "memory_verified"]);
  for (const row of audit.rows) {
    assert.ok(memoryIds.includes(String(row.details.memoryId)));
    assert.equal(row.details.sourceTaskId, sourceTaskId);
    assert.equal(row.details.category, "learning");
  }

  const verifiedContext = await loadProjectMemoryRows(db, verifiedMarker, 20);
  assert.ok(verifiedContext.some(row => row.content.includes(verifiedMarker) && row.source_task_id === sourceTaskId),
    "owner-verified memory must enter retrieval context");

  const rejectedContext = await loadProjectMemoryRows(db, rejectedMarker, 20);
  assert.ok(!rejectedContext.some(row => row.content.includes(rejectedMarker)),
    "rejected memory must never enter retrieval context");

  const repeatedVerify = await fetch(baseUrl + "/api/agent/memory/" + memoryIds[0] + "/verification", {
    method: "POST", headers, body: JSON.stringify({ status: "rejected" })
  });
  assert.equal(repeatedVerify.status, 404, "a verified memory must not be silently reclassified");
  const finalStatus = await db.query("SELECT verification_status FROM agent_memory WHERE id=$1", [memoryIds[0]]);
  assert.equal(finalStatus.rows[0].verification_status, "verified");
});
