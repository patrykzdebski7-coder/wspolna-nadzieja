import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const serviceWorker = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");

test("all application stylesheets are valid head assets and exist", () => {
  const head = html.match(/<head\\b[^>]*>([\\s\\S]*?)<\\/head>/i)?.[1];
  assert.ok(head, "index.html must contain a head element");
  assert.doesNotMatch(head, /\\\\n\\s*<link/i, "stylesheet tags must be separated by real newlines, not literal \\n text");
  const links = [...head.matchAll(/<link\\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi)].map(match => match[1]);
  assert.ok(links.length >= 5, "the complete interface stylesheet stack must be linked");
  for (const href of links) {
    assert.ok(href.startsWith("/") && !href.includes(".."), "stylesheet URL must be a safe root-relative asset");
    assert.ok(existsSync(new URL("../public" + href, import.meta.url)), "missing stylesheet: " + href);
  }
  assert.ok(links.includes("/next-interface.css"), "the current mobile-first interface stylesheet must load");
});

test("service worker precaches every stylesheet used by the interface", () => {
  const head = html.match(/<head\\b[^>]*>([\\s\\S]*?)<\\/head>/i)?.[1] || "";
  const links = [...head.matchAll(/<link\\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi)].map(match => match[1]);
  const shell = serviceWorker.match(/const APP_SHELL = \\[(.*?)\\];/s)?.[1] || "";
  for (const href of links) assert.ok(shell.includes('"' + href + '"'), "offline shell is missing " + href);
  assert.match(serviceWorker, /wspolna-nadzieja-shell-v\\d+/, "cache name must be versioned");
});
