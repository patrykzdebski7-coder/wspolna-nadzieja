import test from "node:test";
import assert from "node:assert/strict";
import { dispatchMcpRequest } from "../mcp-bridge.js";

function fakePool(rows = []) {
  const calls = [];
  return {
    calls,
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes("SELECT request.id AS")) return { rowCount: rows.length, rows };
      return { rowCount: 1, rows: [] };
    }
  };
}

test("MCP initialize advertises only the two restricted Brain tools", async () => {
  const result = await dispatchMcpRequest({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
  assert.equal(result.body.result.serverInfo.name, "wspolna-nadzieja");
  const tools = await dispatchMcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.deepEqual(tools.body.result.tools.map(tool => tool.name), ["send_message_to_brain", "get_brain_message_result"]);
});

test("send_message_to_brain queues only a Brain-directed message with bounded content", async () => {
  const pool = fakePool();
  const result = await dispatchMcpRequest({
    jsonrpc: "2.0", id: "send-1", method: "tools/call",
    params: { name: "send_message_to_brain", arguments: { message: "Sprawdź postęp projektu", conversationId: "test-123" } }
  }, { pool });
  assert.equal(result.body.id, "send-1");
  assert.match(result.body.result.content[0].text, /"status":"queued"/);
  assert.match(pool.calls[0].sql, /'brain'/);
  assert.deepEqual(pool.calls[0].params.slice(1), ["ChatGPT MCP bridge", "Sprawdź postęp projektu", "test-123"]);
});

test("message result lookup is scoped to Brain messages and returns a reply", async () => {
  const pool = fakePool([{ messageId: "m-1", status: "completed", answer: "Odpowiedź Mózgu" }]);
  const result = await dispatchMcpRequest({
    jsonrpc: "2.0", id: 3, method: "tools/call",
    params: { name: "get_brain_message_result", arguments: { messageId: "m-1" } }
  }, { pool });
  assert.match(pool.calls[0].sql, /request\.recipient = 'brain'/);
  assert.match(result.body.result.content[0].text, /Odpowiedź Mózgu/);
});

test("invalid requests and notifications follow JSON-RPC response rules", async () => {
  const invalid = await dispatchMcpRequest({ method: "tools/list" });
  assert.equal(invalid.body.error.code, -32600);
  const notification = await dispatchMcpRequest({ jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(notification.status, 202);
  assert.equal(notification.body, null);
});

test("tool errors do not leak SQL or internal exception details", async () => {
  const pool = { async query() { throw new Error("secret SQL details"); } };
  const result = await dispatchMcpRequest({
    jsonrpc: "2.0", id: 4, method: "tools/call",
    params: { name: "send_message_to_brain", arguments: { message: "test" } }
  }, { pool });
  assert.equal(result.body.result.isError, true);
  assert.doesNotMatch(result.body.result.content[0].text, /secret SQL details/);
});
