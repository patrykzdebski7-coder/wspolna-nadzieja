import test from "node:test";
import assert from "node:assert/strict";
import { constantTimeTokenMatch, validateIntegrationReply } from "./integration-security.js";

test("token integracji wymaga niepustej zgodnej wartości", () => {
  assert.equal(constantTimeTokenMatch("secret-token", "secret-token"), true);
  assert.equal(constantTimeTokenMatch("wrong-token", "secret-token"), false);
  assert.equal(constantTimeTokenMatch("", ""), false);
  assert.equal(constantTimeTokenMatch("secret-token", ""), false);
});

test("odpowiedź Doradcy dopuszcza wyłącznie brain i engineer", () => {
  const valid = validateIntegrationReply({
    recipient: "brain", type: "analysis_result", topic: "Ocena", content: "Wynik"
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.value.recipient, "brain");
  assert.equal(validateIntegrationReply({
    recipient: "system", type: "analysis_result", topic: "Ocena", content: "Wynik"
  }).ok, false);
});

test("walidator odrzuca niedozwolony typ i przekroczone limity", () => {
  const base = { recipient: "engineer", type: "review_result", topic: "Temat", content: "Treść" };
  assert.equal(validateIntegrationReply({ ...base, type: "task_approved" }).ok, false);
  assert.equal(validateIntegrationReply({ ...base, topic: "x".repeat(161) }).ok, false);
  assert.equal(validateIntegrationReply({ ...base, content: "x".repeat(5001) }).ok, false);
  assert.equal(validateIntegrationReply({ ...base, correlationId: {} }).ok, false);
});

test("walidator normalizuje białe znaki i pusty identyfikator korelacji", () => {
  const result = validateIntegrationReply({
    recipient: " brain ", type: " analysis_result ", topic: " Ocena ", content: " Wynik ", correlationId: " "
  });
  assert.deepEqual(result.value, {
    recipient: "brain", type: "analysis_result", topic: "Ocena", content: "Wynik", correlationId: null
  });
});
