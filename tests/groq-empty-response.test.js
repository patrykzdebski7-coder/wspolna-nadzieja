import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

test("Groq empty completion is retried once, then fails clearly if still empty", async t => {
  const port = await freePort();
  const baseUrl = "http://127.0.0.1:" + port;
  const child = spawn(process.execPath, [
    "--import", resolve("tests/mock-groq-empty-response.js"), "server.js"
  ], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_URL: "",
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
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error("Server exited before ready: " + logs);
    try {
      const response = await fetch(baseUrl + "/health");
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(ready, true, "server did not become ready: " + logs);

  const request = message => fetch(baseUrl + "/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      role: "brain",
      message,
      conversationId: "groq_empty_" + randomUUID().replaceAll("-", ""),
      history: [],
      mode: "quick"
    })
  });

  const recovered = await request("Próba ponowienia pustej odpowiedzi.");
  const recoveredBody = await recovered.json();
  assert.equal(recovered.status, 200, JSON.stringify(recoveredBody));
  assert.equal(recoveredBody.answer, "Odpowiedź po ponowieniu.");

  const stillEmpty = await request("EMPTY_ALWAYS_MARKER");
  const emptyBody = await stillEmpty.json();
  assert.equal(stillEmpty.status, 502, JSON.stringify(emptyBody));
  assert.equal(emptyBody.error, "Model AI zwrócił pustą odpowiedź.");

  const mixedRetry = await request("RETRY_429_EMPTY_THEN_OK_MARKER");
  const mixedRetryBody = await mixedRetry.json();
  assert.equal(mixedRetry.status, 200, JSON.stringify(mixedRetryBody));
  assert.equal(mixedRetryBody.answer, "Odpowiedź po dwóch różnych ponowieniach.");
});
