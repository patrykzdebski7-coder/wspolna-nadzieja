import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const serviceWorker = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");

test("all application stylesheets are valid head assets and exist", () => {
  const start = html.indexOf("<head");
  const end = html.indexOf("</head>");
  assert.ok(start >= 0 && end > start, "index.html must contain a head element");
  const head = html.slice(start, end);
  assert.equal(head.includes("\\n  <link"), false, "stylesheet tags must use real newlines, not literal backslash-n text");
  const links = [...head.matchAll(/href="([^"]+\\.css)"/g)].map(match => match[1]);
  assert.ok(links.length >= 5, "the complete interface stylesheet stack must be linked");
  for (const href of links) {
    assert.ok(href.startsWith("/") && !href.includes(".."), "stylesheet URL must be a safe root-relative asset");
    assert.ok(existsSync(new URL("../public" + href, import.meta.url)), "missing stylesheet: " + href);
  }
  assert.ok(links.includes("/next-interface.css"), "the current mobile-first interface stylesheet must load");
});

test("service worker precaches every stylesheet used by the interface", () => {
  const start = html.indexOf("<head");
  const end = html.indexOf("</head>");
  const head = html.slice(start, end);
  const links = [...head.matchAll(/href="([^"]+\\.css)"/g)].map(match => match[1]);
  assert.ok(serviceWorker.includes("const CACHE_NAME ="), "service worker cache must be versioned");
  for (const href of links) assert.ok(serviceWorker.includes('"' + href + '"'), "offline shell is missing " + href);
});
