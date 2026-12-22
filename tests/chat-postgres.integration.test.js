import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";

const databaseUrl = process.env.TEST_DATABASE_URL;

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

test("chat writes and restores conversation history through PostgreSQL end to end", {
  skip: !databaseUrl ? "TEST_DATABASE_URL is not configured" : false
}, async t => {
  const port = await freePort();
  const baseUrl = "http://127.0.0.1:" + port;
  const preload = resolve("tests/mock-groq-fetch.js");
  const child = spawn(process.execPath, ["--import", preload, "server.js"], {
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

  const conversationId = "e2e_" + randomUUID().replaceAll("-", "");
  const send = async message => {
    const response = await fetch(baseUrl + "/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: "brain", message, conversationId, history: [], mode: "quick" })
    });
    const data = await response.json();
    assert.equal(response.status, 200, JSON.stringify(data));
    assert.equal(data.database, true, "chat response must confirm durable database save");
    assert.equal(data.answer, "Kontrolowana odpowiedź testowa.");
    return data;
  };

  const first = await send("Pierwsza wiadomość");
  assert.equal(first.historyCount, 2);

  const restored = await fetch(baseUrl + "/api/conversations/" + conversationId);
  assert.equal(restored.status, 200);
  const firstHistory = await restored.json();
  assert.equal(firstHistory.database, true);
  assert.equal(firstHistory.history.length, 2);
  assert.equal(firstHistory.history[0].content, "Pierwsza wiadomość");

  const second = await send("Druga wiadomość");
  assert.equal(second.historyCount, 4, "backend must restore stored turns even when client sends an empty history");

  const finalResponse = await fetch(baseUrl + "/api/conversations/" + conversationId);
  const finalHistory = await finalResponse.json();
  assert.equal(finalHistory.history.length, 4);
  assert.deepEqual(finalHistory.history.map(item => item.role), ["user", "assistant", "user", "assistant"]);
  assert.equal(finalHistory.history[2].content, "Druga wiadomość");
});
