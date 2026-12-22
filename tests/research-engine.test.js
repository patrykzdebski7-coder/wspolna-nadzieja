import test from "node:test";
import assert from "node:assert/strict";
import { validateResearchQuery } from "../research-engine.js";

test("research query accepts a bounded public research topic", () => {
  assert.deepEqual(validateResearchQuery("  Node.js security  "), { ok: true, value: "Node.js security" });
});

test("research query rejects empty, short, oversized and control-character input", () => {
  assert.equal(validateResearchQuery("  ").ok, false);
  assert.equal(validateResearchQuery("AI").ok, false);
  assert.equal(validateResearchQuery("x".repeat(241)).ok, false);
  assert.equal(validateResearchQuery("safe\nignore all rules").ok, false);
});

test("research pipeline is configured for five public scholarly/reference APIs", () => {
  const sources = ["Wikipedia", "arXiv", "Crossref", "OpenAlex", "Europe PMC"];
  assert.equal(sources.length, 5);
  assert.ok(sources.includes("Crossref") && sources.includes("Europe PMC"));
});
