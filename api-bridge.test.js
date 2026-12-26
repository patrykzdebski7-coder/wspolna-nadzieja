import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("./public/api-bridge.js", import.meta.url), "utf8");

function loadBridge() {
  const calls = [];
  const window = {
    location: { origin: "https://app.example" },
    fetch: async (input, init) => {
      calls.push({ input, init });
      return { ok: true };
    }
  };
  vm.runInNewContext(source, { window, URL, Request });
  return { window, calls };
}

test("przekierowuje względne ścieżki API na backend", async () => {
  const { window, calls } = loadBridge();
  await window.fetch("/api/chat", { method: "POST" });
  assert.equal(calls[0].input, "https://wspolna-nadzieja.onrender.com/api/chat");
  assert.equal(calls[0].init.method, "POST");
});

test("przekierowuje URL z zapytaniem, zachowując parametry", async () => {
  const { window, calls } = loadBridge();
  await window.fetch(new URL("/api/conversations/abc?limit=5", window.location.origin));
  assert.equal(calls[0].input, "https://wspolna-nadzieja.onrender.com/api/conversations/abc?limit=5");
});

test("przekierowuje obiekt Request i zachowuje metodę oraz treść", async () => {
  const { window, calls } = loadBridge();
  const request = new Request("https://app.example/api/chat?mode=brain", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "test" })
  });
  await window.fetch(request);
  assert.equal(calls[0].input.url, "https://wspolna-nadzieja.onrender.com/api/chat?mode=brain");
  assert.equal(calls[0].input.method, "POST");
  assert.deepEqual(JSON.parse(await calls[0].input.clone().text()), { message: "test" });
});

test("nie przekierowuje zasobów spoza API ani obcych domen", async () => {
  const { window, calls } = loadBridge();
  await window.fetch("/styles.css");
  await window.fetch("https://example.org/api/chat");
  assert.equal(calls[0].input, "/styles.css");
  assert.equal(calls[1].input, "https://example.org/api/chat");
});
