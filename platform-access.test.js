import test from "node:test";
import assert from "node:assert/strict";
import { loadRenderReadOnlySnapshot } from "./platform-access.js";

test("reports missing Render credentials without exposing or requiring a secret", async () => {
  const oldKey = process.env.RENDER_API_KEY;
  const oldService = process.env.RENDER_SERVICE_ID;
  delete process.env.RENDER_API_KEY;
  delete process.env.RENDER_SERVICE_ID;
  const result = await loadRenderReadOnlySnapshot();
  assert.equal(result.configured, false);
  assert.match(result.message, /RENDER_API_KEY/);
  if (oldKey === undefined) delete process.env.RENDER_API_KEY; else process.env.RENDER_API_KEY = oldKey;
  if (oldService === undefined) delete process.env.RENDER_SERVICE_ID; else process.env.RENDER_SERVICE_ID = oldService;
});

test("rejects malformed Render service identifiers before network access", async () => {
  const oldKey = process.env.RENDER_API_KEY;
  const oldService = process.env.RENDER_SERVICE_ID;
  process.env.RENDER_API_KEY = "test-secret";
  process.env.RENDER_SERVICE_ID = "https://example.com";
  const result = await loadRenderReadOnlySnapshot();
  assert.equal(result.available, false);
  assert.match(result.error, /identyfikator/);
  assert.equal(JSON.stringify(result).includes("test-secret"), false);
  if (oldKey === undefined) delete process.env.RENDER_API_KEY; else process.env.RENDER_API_KEY = oldKey;
  if (oldService === undefined) delete process.env.RENDER_SERVICE_ID; else process.env.RENDER_SERVICE_ID = oldService;
});
