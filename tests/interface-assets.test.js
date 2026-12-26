import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const serviceWorker = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const stylesheets = ["/styles.css", "/magic-theme.css", "/app-shell.css", "/overhaul.css", "/next-interface.css", "/world.css"];

function headMarkup() {
  const start = html.indexOf("<head");
  const end = html.indexOf("</head>");
  assert.ok(start >= 0 && end > start, "index.html must contain a head element");
  return html.slice(start, end);
}

test("all application stylesheets are linked in the document head and exist", () => {
  const head = headMarkup();
  assert.equal(head.includes("\\n  <link"), false, "stylesheet tags must use real newlines, not literal backslash-n text");
  for (const href of stylesheets) {
    assert.ok(head.includes('rel="stylesheet" href="' + href + '"'), "stylesheet is not linked in head: " + href);
    assert.ok(existsSync(new URL("../public" + href, import.meta.url)), "missing stylesheet: " + href);
  }
});

test("service worker precaches every stylesheet used by the interface and the open-world engine", () => {
  assert.ok(serviceWorker.includes("const CACHE_NAME ="), "service worker cache must be versioned");
  for (const href of stylesheets) assert.ok(serviceWorker.includes('"' + href + '"' ), "offline shell is missing " + href);
  assert.ok(serviceWorker.includes('"/world.js"'), "offline shell is missing the open-world engine");
});
