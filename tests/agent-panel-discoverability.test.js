import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const ui = await readFile(new URL("../public/agent-ui.js", import.meta.url), "utf8");

test("Agent is discoverable near the start of the mobile navigation", () => {
  const brain = html.indexOf('data-tab="brain"');
  const agent = html.indexOf('data-tab="agent"');
  const innovation = html.indexOf('data-tab="innovation"');
  assert.ok(brain >= 0 && agent > brain && innovation > agent, "Agent should appear directly after Mózg");
});

test("Autonomous learning settings are placed immediately after owner connection", () => {
  const ownerCard = html.indexOf('id="saveAgentToken"');
  const settings = html.indexOf('id="agent-settings"');
  const newTask = html.indexOf('id="agentTaskKind"');
  assert.ok(ownerCard >= 0 && settings > ownerCard && newTask > settings);
  assert.match(html, /id="agentAutonomousAnalysis" type="checkbox"/);
  assert.match(html, /id="agentStatus"/);
});

test("Autonomous settings cannot be changed until the owner API connection succeeds", () => {
  assert.match(ui, /function setOwnerControlsEnabled\(enabled\)/);
  assert.match(ui, /setOwnerControlsEnabled\(false\)/);
  assert.match(ui, /setOwnerControlsEnabled\(true\)/);
  assert.match(ui, /Sprawdzam bezpieczne połączenie/);
  assert.match(ui, /Nie udało się połączyć z panelem właściciela/);
});

test("Owner settings remain usable when the optional identity lookup is slow or unavailable", () => {
  const refreshStart = ui.indexOf("async function refresh()");
  const refreshEnd = ui.indexOf("async function refreshRepairProposals()", refreshStart);
  const refresh = ui.slice(refreshStart, refreshEnd);
  const requiredRequests = refresh.slice(0, refresh.indexOf("setOwnerControlsEnabled(true)"));
  assert.match(requiredRequests, /api\("\/status"\)/);
  assert.doesNotMatch(requiredRequests, /api\("\/identity"\)/);
  assert.ok(refresh.indexOf("setOwnerControlsEnabled(true)") < refresh.indexOf('api("/identity")'));
  assert.match(refresh, /Tożsamość Mózgu chwilowo niedostępna/);
});
