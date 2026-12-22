import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const ui = await readFile(new URL("../public/agent-ui.js", import.meta.url), "utf8");

test("Agent panel exposes the council and an opt-in deep dialogue checkbox", () => {
  assert.match(html, /id="agentCouncilCard"/);
  assert.match(html, /id="councilTopic"/);
  assert.match(html, /id="councilContext"/);
  assert.match(html, /id="councilDeepDialogue" type="checkbox"/);
  assert.match(html, /id="runCognitiveCouncil"/);
  assert.match(html, /9 wywołań modelu/);
  assert.match(html, /13/);
});

test("UI sends only an explicit checkbox boolean to the council API", () => {
  assert.match(ui, /deepDialogue: councilDeepDialogue\?\.checked === true/);
  assert.match(ui, /api\("\/council"/);
});
