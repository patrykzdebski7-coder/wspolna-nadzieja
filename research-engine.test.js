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
  assert.equal(validateResearchQuery("abc\\nxyz").ok, false);
});
