import test from "node:test";
import assert from "node:assert/strict";
import { extractPublicResearchQuery } from "../research-intent.js";

test("extracts a clean topic from an explicit Polish internet request", () => {
  assert.equal(extractPublicResearchQuery("Sprawdź w internecie: aktualne informacje o Node.js"), "aktualne informacje o Node.js");
  assert.equal(extractPublicResearchQuery("Wyszukaj w sieci publikacje o bezpieczeństwie API"), "o bezpieczeństwie API");
});

test("recognizes source/documentation research requests", () => {
  assert.equal(extractPublicResearchQuery("Znajdź dokumentację PostgreSQL"), "PostgreSQL");
  assert.equal(extractPublicResearchQuery("Zbadaj źródła dotyczące ochrony przed SSRF"), "dotyczące ochrony przed SSRF");
});

test("does not start research without an explicit action and research target", () => {
  assert.equal(extractPublicResearchQuery("Cześć, jak działa Node.js?"), null);
  assert.equal(extractPublicResearchQuery("Sprawdź ten pomysł"), null);
  assert.equal(extractPublicResearchQuery("W internecie jest dużo informacji"), null);
  assert.equal(extractPublicResearchQuery(""), null);
  assert.equal(extractPublicResearchQuery("x".repeat(2001)), null);
});
