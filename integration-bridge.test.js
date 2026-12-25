import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { registerAgent } from "./agent.js";

function createPool() {
  const calls = [];
  const inbox = new Map([["inbox-1", "queued"]]);
  const pool = {
    calls,
    failStatusQuery: false,
    async query(sql, params = []) {
      const statement = String(sql);
      calls.push({ statement, params });
      if (statement.includes("SELECT COUNT(*)::int AS pending")) {
        if (pool.failStatusQuery) throw new Error("simulated database outage");
        return { rows: [{ pending: 2 }], rowCount: 1 };
      }
      if (statement.includes("FROM agent_messages") && statement.includes("recipient='advisor'") && statement.includes("status='queued'")) {
        return {
          rows: [...inbox.entries()].filter(([, status]) => status === "queued").map(([id]) => ({
            id,
            sender: "brain",
            type: "analysis_request",
            topic: "Ocena mostu",
            content: "Sprawdź ograniczenia integracji.",
            correlationId: "corr-1",
            createdAt: "2026-12-22T12:00:00.000Z"
          })),
          rowCount: 1
        };
      }
      if (statement.startsWith("UPDATE agent_messages SET read_at=COALESCE")) {
        const id = params[0];
        return inbox.get(id) === "queued"
          ? { rows: [{ id, recipient: "advisor", status: "queued" }], rowCount: 1 }
          : { rows: [], rowCount: 0 };
      }
      if (statement.startsWith("UPDATE agent_messages SET status='read'")) {
        const id = params[0];
        if (inbox.get(id) !== "queued") return { rows: [], rowCount: 0 };
        inbox.set(id, "read");
        return { rows: [{ id }], rowCount: 1 };
      }
      if (statement.includes("LEFT JOIN agent_messages AS reply")) {
        return params[0] === "job-result"
          ? { rows: [{
              id: "job-result", agent: "skeptic", status: "completed", attemptCount: 1,
              lastError: null, correlationId: "corr-result", createdAt: "2026-12-25T10:00:00.000Z",
              processedAt: "2026-12-25T10:00:02.000Z", replyId: "reply-result",
              answer: "Wykryłem dwa ryzyka.", replyCreatedAt: "2026-12-25T10:00:02.000Z"
            }], rowCount: 1 }
          : { rows: [], rowCount: 0 };
      }
      if (statement.startsWith("SELECT status FROM agent_messages")) {
        const status = inbox.get(params[0]);
        return status ? { rows: [{ status }], rowCount: 1 } : { rows: [], rowCount: 0 };
      }
      return { rows: [], rowCount: 1 };
    }
  };
  return pool;
}

async function startBridgeServer(t, token) {
  const previous = process.env.CHATGPT_BRIDGE_TOKEN;
  const previousBaseUrl = process.env.RENDER_EXTERNAL_URL;
  if (token === undefined) delete process.env.CHATGPT_BRIDGE_TOKEN;
  else process.env.CHATGPT_BRIDGE_TOKEN = token;

  const pool = createPool();
  const app = express();
  app.use(express.json());
  registerAgent(app, { pool, isDbReady: () => true, askGroq: async () => "unused", model: "test-model" });
  const server = app.listen(0);
  t.after(() => {
    if (previous === undefined) delete process.env.CHATGPT_BRIDGE_TOKEN;
    else process.env.CHATGPT_BRIDGE_TOKEN = previous;
    if (previousBaseUrl === undefined) delete process.env.RENDER_EXTERNAL_URL;
    else process.env.RENDER_EXTERNAL_URL = previousBaseUrl;
    return new Promise(resolve => server.close(resolve));
  });
  await new Promise(resolve => server.once("listening", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  process.env.RENDER_EXTERNAL_URL = url;
  return {
    pool,
    url,
    headers: { authorization: "Bearer " + (token || ""), "content-type": "application/json" }
  };
}

test("restricted bridge rejects requests without a configured token", async t => {
  const bridge = await startBridgeServer(t, undefined);
  const response = await fetch(bridge.url + "/api/integration/status");
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /CHATGPT_BRIDGE_TOKEN/);
  assert.equal(bridge.pool.calls.length, 0, "wyłączona integracja nie może inicjalizować bazy");
});

test("restricted bridge authenticates, limits inbox scope, acknowledges and accepts only safe advisor replies", async t => {
  const bridge = await startBridgeServer(t, "test-bridge-token");

  const denied = await fetch(bridge.url + "/api/integration/status");
  assert.equal(denied.status, 401);
  assert.equal(bridge.pool.calls.length, 0, "nieautoryzowane żądanie nie może dotykać bazy");

  const status = await fetch(bridge.url + "/api/integration/status", { headers: bridge.headers });
  assert.equal(status.status, 200);
  const statusBody = await status.json();
  assert.equal(statusBody.status, "ready");
  assert.equal(statusBody.inboxPending, 2);
  assert.deepEqual(statusBody.capabilities, ["read_advisor_inbox", "ack_advisor_message", "send_advisor_reply", "run_cognitive_council"]);
  assert.ok(statusBody.restrictions.includes("no_merge"));
  assert.ok(statusBody.restrictions.includes("no_deploy"));

  const inbox = await fetch(bridge.url + "/api/integration/inbox?limit=999", { headers: bridge.headers });
  assert.equal(inbox.status, 200);
  const inboxBody = await inbox.json();
  assert.equal(inboxBody.limit, 20);
  assert.equal(inboxBody.messages.length, 1);
  assert.equal(inboxBody.messages[0].sender, "brain");

  const ack = await fetch(bridge.url + "/api/integration/inbox/inbox-1/ack", {
    method: "POST",
    headers: bridge.headers,
    body: "{}"
  });
  assert.equal(ack.status, 200);
  assert.deepEqual(await ack.json(), { id: "inbox-1", status: "read" });

  const repeatedAck = await fetch(bridge.url + "/api/integration/inbox/inbox-1/ack", {
    method: "POST",
    headers: bridge.headers,
    body: "{}"
  });
  assert.equal(repeatedAck.status, 200);
  assert.deepEqual(await repeatedAck.json(), { id: "inbox-1", status: "read" });

  const missingAck = await fetch(bridge.url + "/api/integration/inbox/does-not-exist/ack", {
    method: "POST",
    headers: bridge.headers,
    body: "{}"
  });
  assert.equal(missingAck.status, 404);

  const invalid = await fetch(bridge.url + "/api/integration/messages", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({
      recipient: "system",
      type: "status_update",
      topic: "Niedozwolone",
      content: "Próba wysłania poza ograniczonym zakresem."
    })
  });
  assert.equal(invalid.status, 400);

  const reply = await fetch(bridge.url + "/api/integration/messages", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({
      recipient: "brain",
      type: "review_result",
      topic: "Ocena mostu",
      content: "Odpowiedź testowa Doradcy.",
      correlationId: "corr-1"
    })
  });
  assert.equal(reply.status, 201);
  const replyBody = await reply.json();
  assert.equal(replyBody.sender, "advisor");
  assert.equal(replyBody.recipient, "brain");
  assert.equal(replyBody.status, "queued");

  const inserts = bridge.pool.calls.filter(call => call.statement.includes("INSERT INTO agent_messages"));
  assert.equal(inserts.length, 1);
  assert.ok(inserts[0].statement.includes("VALUES($1,'advisor',$2,$3,$4,$5,$6)"));
  assert.equal(inserts[0].params[1], "brain");
  assert.equal(inserts[0].params[2], "review_result");
});

test("restricted bridge rejects oversized and malformed advisor messages before database writes", async t => {
  const bridge = await startBridgeServer(t, "test-bridge-token");
  const before = bridge.pool.calls.length;

  const oversized = await fetch(bridge.url + "/api/integration/messages", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({
      recipient: "brain",
      type: "review_result",
      topic: "Limit treści",
      content: "x".repeat(5001)
    })
  });
  assert.equal(oversized.status, 400);

  const malformed = await fetch(bridge.url + "/api/integration/messages", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({
      recipient: "brain",
      type: "review_result",
      topic: "Brak treści",
      content: "   "
    })
  });
  assert.equal(malformed.status, 400);

  const invalidType = await fetch(bridge.url + "/api/integration/messages", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({
      recipient: "brain",
      type: "analysis_request",
      topic: "Nieprawidłowy typ",
      content: "Doradca nie może inicjować tego typu żądania."
    })
  });
  assert.equal(invalidType.status, 400);

  assert.equal(
    bridge.pool.calls.slice(before).filter(call => call.statement.includes("INSERT INTO agent_messages")).length,
    0,
    "nieprawidłowe wiadomości nie mogą trafić do bazy"
  );
});

test("restricted bridge rate-limits authenticated clients and reports database outages safely", async t => {
  const bridge = await startBridgeServer(t, "test-bridge-token");

  let last;
  for (let i = 0; i < 30; i++) {
    last = await fetch(bridge.url + "/api/integration/status", { headers: bridge.headers });
    assert.equal(last.status, 200);
  }
  const limited = await fetch(bridge.url + "/api/integration/status", { headers: bridge.headers });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("retry-after")) >= 1);

  const outageBridge = await startBridgeServer(t, "test-bridge-token");
  outageBridge.pool.failStatusQuery = true;
  const unavailable = await fetch(outageBridge.url + "/api/integration/status", { headers: outageBridge.headers });
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), { error: "Nie można odczytać statusu integracji." });
});

test("restricted bridge rejects malformed JSON before any message is written", async t => {
  const bridge = await startBridgeServer(t, "test-bridge-token");
  const before = bridge.pool.calls.filter(call => call.statement.includes("INSERT INTO agent_messages")).length;

  const response = await fetch(bridge.url + "/api/integration/messages", {
    method: "POST",
    headers: bridge.headers,
    body: '{"recipient":"brain","type":'
  });
  assert.equal(response.status, 400);

  const after = bridge.pool.calls.filter(call => call.statement.includes("INSERT INTO agent_messages")).length;
  assert.equal(after, before);
});

test("restricted bridge exposes analysis-only council with bridge authentication", async t => {
  const bridge = await startBridgeServer(t, "test-bridge-token");

  const denied = await fetch(bridge.url + "/api/integration/council", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ topic: "Jak oceniasz rozwój Wspólnej Nadziei?" })
  });
  assert.equal(denied.status, 401);

  const invalid = await fetch(bridge.url + "/api/integration/council", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({ topic: "   " })
  });
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).error, /temat/i);

  const status = await fetch(bridge.url + "/api/integration/status", { headers: bridge.headers });
  const statusBody = await status.json();
  assert.ok(statusBody.capabilities.includes("run_cognitive_council"));
  assert.ok(statusBody.restrictions.includes("no_owner_access"));
  assert.ok(statusBody.restrictions.includes("no_deploy"));
});


test("MCP endpoint authenticates, initializes and advertises only restricted bridge tools", async t => {
  const bridge = await startBridgeServer(t, "test-bridge-token");

  const denied = await fetch(bridge.url + "/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } })
  });
  assert.equal(denied.status, 401);

  const initialized = await fetch(bridge.url + "/mcp", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } })
  });
  assert.equal(initialized.status, 200);
  const initBody = await initialized.json();
  assert.equal(initBody.result.protocolVersion, "2025-03-26");
  assert.deepEqual(initBody.result.capabilities, { tools: {} });
  assert.equal(initBody.result.serverInfo.name, "wspolna-nadzieja");

  const listed = await fetch(bridge.url + "/mcp", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" })
  });
  assert.equal(listed.status, 200);
  const listBody = await listed.json();
  assert.deepEqual(
    listBody.result.tools.map(tool => tool.name),
    ["get_bridge_status", "ask_cognitive_council", "chat_with_agent", "send_agent_message", "read_agent_message", "read_agent_inbox", "acknowledge_agent_message", "read_advisor_inbox", "acknowledge_advisor_message", "send_advisor_message"]
  );
  assert.ok(listBody.result.tools.every(tool => tool.inputSchema.additionalProperties === false));

  const status = await fetch(bridge.url + "/mcp", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({
      jsonrpc: "2.0", id: 3, method: "tools/call",
      params: { name: "get_bridge_status", arguments: {} }
    })
  });
  assert.equal(status.status, 200);
  const statusBody = await status.json();
  assert.equal(statusBody.result.structuredContent.status, "ready");
  assert.ok(statusBody.result.structuredContent.restrictions.includes("no_deploy"));

  const unknown = await fetch(bridge.url + "/mcp", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({
      jsonrpc: "2.0", id: 4, method: "tools/call",
      params: { name: "run_shell", arguments: {} }
    })
  });
  assert.equal(unknown.status, 200);
  const unknownBody = await unknown.json();
  assert.equal(unknownBody.result.isError, true);
});


test("five-agent bridge validates roles and persists queued messages for every agent", async t => {
  const bridge = await startBridgeServer(t, "test-bridge-token");
  for (const agent of ["brain", "advisor", "engineer", "skeptic", "developer"]) {
    const response = await fetch(bridge.url + "/api/integration/agent/messages", {
      method: "POST",
      headers: bridge.headers,
      body: JSON.stringify({ agent, topic: "Test " + agent, content: "Sprawdź bezpieczny przepływ." })
    });
    assert.equal(response.status, 201, "agent " + agent + " powinien przyjąć wiadomość");
    const body = await response.json();
    assert.equal(body.agent, agent);
    assert.equal(body.status, "queued");
    assert.ok(body.id);
    assert.ok(body.correlationId);
  }

  const inserts = bridge.pool.calls.filter(call => call.statement.includes("INSERT INTO agent_messages"));
  assert.equal(inserts.length, 5);
  assert.deepEqual(inserts.map(call => call.params[1]), ["brain", "advisor", "engineer", "skeptic", "developer"]);

  const invalidRole = await fetch(bridge.url + "/api/integration/agent/messages", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({ agent: "owner", topic: "Nie", content: "Niedozwolony odbiorca." })
  });
  assert.equal(invalidRole.status, 400);
});

test("five-agent direct chat rejects invalid input and stores request plus answer", async t => {
  const bridge = await startBridgeServer(t, "test-bridge-token");

  const invalidRole = await fetch(bridge.url + "/api/integration/agent/chat", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({ agent: "root", message: "Nie nadawaj uprawnień." })
  });
  assert.equal(invalidRole.status, 400);

  const emptyMessage = await fetch(bridge.url + "/api/integration/agent/chat", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({ agent: "brain", message: "   " })
  });
  assert.equal(emptyMessage.status, 400);

  const oversized = await fetch(bridge.url + "/api/integration/agent/chat", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({ agent: "brain", message: "x".repeat(5001) })
  });
  assert.equal(oversized.status, 413);

  const before = bridge.pool.calls.filter(call => call.statement.includes("INSERT INTO agent_messages")).length;
  const response = await fetch(bridge.url + "/api/integration/agent/chat", {
    method: "POST",
    headers: bridge.headers,
    body: JSON.stringify({ agent: "brain", message: "Oceń priorytet projektu.", context: "Kontekst testowy", conversationId: "test-conversation-1" })
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.agent, "brain");
  assert.equal(body.answer, "unused");
  assert.equal(body.conversationId, "test-conversation-1");
  assert.ok(body.messageId);

  const inserts = bridge.pool.calls.filter(call => call.statement.includes("INSERT INTO agent_messages"));
  assert.equal(inserts.length - before, 2, "rozmowa zapisuje żądanie i odpowiedź");
  assert.equal(inserts.at(-2).params[1], "brain");
  assert.equal(inserts.at(-2).params[4], "test-conversation-1");
  assert.equal(inserts.at(-1).params[1], "brain");
  assert.equal(inserts.at(-1).params[4], "test-conversation-1");
  assert.ok(inserts.slice(-2).every(call => /status,processed_at/.test(call.statement)));
  assert.ok(inserts.slice(-2).every(call => /'completed',NOW\(\)/.test(call.statement)),
    "synchronous chat history must not be re-queued for the background worker");
});

test("acknowledging a five-agent message does not remove it from the worker queue", async t => {
  const bridge = await startBridgeServer(t, "test-bridge-token");
  const response = await fetch(bridge.url + "/api/integration/agent/inbox/inbox-1/ack", {
    method: "POST",
    headers: bridge.headers,
    body: "{}"
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    id: "inbox-1", agent: "advisor", status: "queued", acknowledged: true
  });
  const ackQuery = bridge.pool.calls.find(call => call.statement.startsWith("UPDATE agent_messages SET read_at=COALESCE"));
  assert.ok(ackQuery);
  assert.doesNotMatch(ackQuery.statement, /SET status/);
});

test("five-agent message result endpoint returns durable reply and protects unknown IDs", async t => {
  const bridge = await startBridgeServer(t, "test-bridge-token");
  const denied = await fetch(bridge.url + "/api/integration/agent/messages/job-result");
  assert.equal(denied.status, 401);

  const response = await fetch(bridge.url + "/api/integration/agent/messages/job-result", { headers: bridge.headers });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.id, "job-result");
  assert.equal(body.agent, "skeptic");
  assert.equal(body.status, "completed");
  assert.equal(body.answer, "Wykryłem dwa ryzyka.");
  assert.equal(body.replyId, "reply-result");
  assert.equal(body.correlationId, "corr-result");

  const missing = await fetch(bridge.url + "/api/integration/agent/messages/not-found", { headers: bridge.headers });
  assert.equal(missing.status, 404);
  const malformed = await fetch(bridge.url + "/api/integration/agent/messages/bad%20id", { headers: bridge.headers });
  assert.equal(malformed.status, 400);
});

test("five-agent inbox validates role and clamps requested page size", async t => {
  const bridge = await startBridgeServer(t, "test-bridge-token");
  const invalid = await fetch(bridge.url + "/api/integration/agent/inbox/owner", { headers: bridge.headers });
  assert.equal(invalid.status, 400);

  const response = await fetch(bridge.url + "/api/integration/agent/inbox/developer?limit=999", { headers: bridge.headers });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.agent, "developer");
  assert.equal(body.limit, 50);
  assert.deepEqual(body.messages, []);
});
