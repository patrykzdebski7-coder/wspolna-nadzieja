import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("./public/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("./public/next-interface.css", import.meta.url), "utf8");
const knowledge = await readFile(new URL("./ai-agent-knowledge.js", import.meta.url), "utf8");

test("new responsive app shell is loaded after existing styles", () => {
  assert.match(html, /href="\/next-interface\.css"/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /\.app-nav/);
  assert.match(css, /#chatPanel/);
});

test("Brain and Advisor share a verified product architecture map", () => {
  assert.match(knowledge, /MAPA PRODUKTU — ZWERYFIKOWANE PUNKTY WEJŚCIA/);
  assert.match(knowledge, /ZASADA POZNAWANIA CAŁEGO KODU/);
  assert.match(knowledge, /public\/agent-ui\.js/);
  assert.match(knowledge, /server\.js/);
  assert.match(knowledge, /nie utożsamiać tego z trenowaniem modelu bazowego/);
});
