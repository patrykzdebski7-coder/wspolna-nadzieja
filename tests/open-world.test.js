import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const world = await readFile(new URL("../public/world.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/world.css", import.meta.url), "utf8");
const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");

test("Kraina Nadziei is a first-class screen inside the single app", () => {
  assert.match(html, /data-tab="world"/);
  assert.match(html, /id="worldPanel"/);
  assert.match(html, /id="worldCanvas"/);
  assert.match(html, /href="\/world\.css"/);
  assert.match(html, /src="\/world\.js"/);
  assert.match(app, /worldPanel\.hidden = !isWorld/);
});

test("open world provides five places, movement, discovery and saved progress", () => {
  for (const id of ["plaza", "brain", "memory", "council", "lab"]) assert.match(world, new RegExp('id:"' + id + '"'));
  assert.match(world, /wn_open_world_v1/);
  assert.match(world, /data-world-move/);
  assert.match(world, /ArrowUp/);
  assert.match(world, /localStorage\.setItem/);
  assert.match(world, /worldDiscoveries/);
});

test("discovered world places open the existing brain, memory, debate and innovation modules", () => {
  assert.match(world, /brain:"brain",memory:"center",council:"debate",lab:"innovation"/);
  for (const id of ["centerPanel", "debatePanel", "innovationPanel"]) assert.match(html, new RegExp('id="' + id + '"'));
});

test("open world controls have mobile responsive styling", () => {
  assert.match(styles, /@media\(max-width:620px\)/);
  assert.match(styles, /touch-action/);
});

test("world guide uses the existing persistent AI chat API without unsafe HTML rendering", () => {
  assert.match(html, /id="worldNpcForm"/);
  assert.match(html, /id="worldNpcMessages"/);
  assert.match(world, /fetch\("\/api\/chat"/);
  assert.match(world, /fetch\("\/api\/conversations\//);
  assert.match(world, /restoreNpcHistory\(\)/);
  assert.match(world, /conversationId:npcConversationId/);
  assert.match(world, /data\.database/);
  assert.match(world, /document\.createTextNode/);
  assert.match(styles, /\.world-npc/);
});


test("Kraina Nadziei is the default visible screen on a fresh install", () => {
  assert.match(html, /data-tab="world" class="active"/);
  assert.match(html, /data-tab="brain">/);
  assert.match(html, /id="worldPanel" class="world-panel"[^>]*aria-label="Otwarty świat Nadziei"/);
  assert.match(html, /id="chatPanel" class="chat-workspace" hidden/);
  assert.match(app, /let role = "world"/);
});


test("Android uses bundled world assets and routes API calls to the live backend", async () => {
  const config = JSON.parse(await readFile(new URL("../capacitor.config.json", import.meta.url), "utf8"));
  const bridge = await readFile(new URL("../public/native-api-bridge.js", import.meta.url), "utf8");
  assert.equal(config.server, undefined, "native app must load bundled assets, not the old production website");
  assert.equal(config.plugins.CapacitorHttp.enabled, true);
  assert.match(html, /src="\/native-api-bridge\.js"/);
  assert.match(bridge, /https:\/\/wspolna-nadzieja\.onrender\.com/);
  assert.match(bridge, /API_ORIGIN \+ url/);
});
