import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const ui = await readFile(new URL("../public/agent-ui.js", import.meta.url), "utf8");
const start = ui.indexOf("async function refreshKnowledge()");
const end = ui.indexOf("async function refresh()", start);
const renderer = ui.slice(start, end);

test("Agent panel exposes a mobile knowledge ledger and status filter", () => {
  for (const id of ["agentKnowledgeCard", "agentKnowledgeFilter", "refreshAgentKnowledge", "agentKnowledgeStatus", "agentKnowledgeList"]) {
    assert.ok(html.includes(id), "missing knowledge ledger UI element: " + id);
  }
  assert.match(html, /Poparte źródłem/);
  assert.doesNotMatch(html, /<option value="verified">/);
});

test("knowledge ledger UI uses owner API, safe text rendering and external-link protections", () => {
  assert.match(ui, /api\("\/knowledge"/);
  assert.match(renderer, /body\.textContent = claim\.claim/);
  assert.match(renderer, /line\.textContent = new Date\(event\.createdAt\)/);
  assert.match(renderer, /link\.rel = "noopener noreferrer"/);
  assert.match(renderer, /link\.target = "_blank"/);
  assert.doesNotMatch(renderer, /innerHTML/);
});

test("owner can review statuses with a reason and inspect immutable history", () => {
  for (const status of ["unverified", "supported", "disputed", "rejected"]) assert.ok(renderer.includes('"' + status + '"'));
  assert.match(renderer, /reason\.value\.trim\(\)\.length < 5/);
  assert.match(renderer, /method: "PATCH"/);
  assert.match(renderer, /\/history/);
});
