import test from "node:test";
import assert from "node:assert/strict";
import { validateResearchQuery } from "./research-engine.js";

test("normalizuje poprawne zapytanie", () => {
  assert.deepEqual(validateResearchQuery("  AI   safety  "), { ok: true, value: "AI safety" });
});

test("odrzuca puste i zbyt krótkie zapytania", () => {
  assert.equal(validateResearchQuery("  ").ok, false);
  assert.equal(validateResearchQuery("AI").ok, false);
});

test("ogranicza długość i znaki sterujące", () => {
  assert.equal(validateResearchQuery("x".repeat(241)).ok, false);
  assert.equal(validateResearchQuery("abc\nxyz").ok, false);
});


test("boundedFetch odrzuca zbyt duży Content-Length przed odczytem treści", async () => {
  const { boundedFetch } = await import("./research-engine.js");
  const originalFetch = globalThis.fetch;
  let bodyRead = false;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: name => name === "content-length" ? "1000001" : null },
    body: { cancel: async () => {} },
    text: async () => { bodyRead = true; return "x"; }
  });
  try {
    await assert.rejects(() => boundedFetch("https://example.test/data"), /limit rozmiaru/);
    assert.equal(bodyRead, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("boundedFetch przerywa strumień natychmiast po przekroczeniu limitu", async () => {
  const { boundedFetch } = await import("./research-engine.js");
  const originalFetch = globalThis.fetch;
  let reads = 0;
  let cancelled = false;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => null },
    body: {
      getReader: () => ({
        read: async () => {
          reads++;
          return { done: false, value: new Uint8Array(600000) };
        },
        cancel: async () => { cancelled = true; }
      })
    }
  });
  try {
    await assert.rejects(() => boundedFetch("https://example.test/stream"), /limit rozmiaru/);
    assert.equal(reads, 2);
    assert.equal(cancelled, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("boundedFetch zwraca kompletną treść, gdy strumień mieści się w limicie", async () => {
  const { boundedFetch } = await import("./research-engine.js");
  const originalFetch = globalThis.fetch;
  const encoder = new TextEncoder();
  const chunks = [encoder.encode("Wspólna "), encoder.encode("Nadzieja")];
  let index = 0;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => null },
    body: {
      getReader: () => ({
        read: async () => index < chunks.length
          ? { done: false, value: chunks[index++] }
          : { done: true, value: undefined },
        cancel: async () => {}
      })
    }
  });
  try {
    assert.equal(await boundedFetch("https://example.test/ok"), "Wspólna Nadzieja");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
