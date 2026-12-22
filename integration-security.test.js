import test from "node:test";
import assert from "node:assert/strict";
import { constantTimeTokenMatch, validateIntegrationReply } from "./integration-security.js";

test("token integracji wymaga niepustej, dokładnie zgodnej wartości", () => {
  assert.equal(constantTimeTokenMatch("secret-token", "secret-token"), true);
  assert.equal(constantTimeTokenMatch("secret-token ", "secret-token"), false);
  assert.equal(constantTimeTokenMatch("wrong-token", "secret-token"), false);
  assert.equal(constantTimeTokenMatch("", ""), false);
  assert.equal(constantTimeTokenMatch("secret-token", ""), false);
  assert.equal(constantTimeTokenMatch(null, "secret-token"), false);
  assert.equal(constantTimeTokenMatch("secret-token", undefined), false);
});

test("odpowiedź Doradcy dopuszcza wyłącznie brain i engineer", () => {
  for (const recipient of ["brain", "engineer"]) {
    assert.equal(validateIntegrationReply({
      recipient, type: "analysis_result", topic: "Ocena", content: "Wynik"
    }).ok, true);
  }
  for (const recipient of ["advisor", "system", "", null]) {
    assert.equal(validateIntegrationReply({
      recipient, type: "analysis_result", topic: "Ocena", content: "Wynik"
    }).ok, false);
  }
});

test("walidator dopuszcza wyłącznie dozwolone typy i odrzuca przekroczone limity", () => {
  const base = { recipient: "engineer", type: "review_result", topic: "Temat", content: "Treść" };
  for (const type of ["analysis_result", "review_result", "improvement_proposal", "status_update"]) {
    assert.equal(validateIntegrationReply({ ...base, type }).ok, true);
  }
  assert.equal(validateIntegrationReply({ ...base, type: "task_approved" }).ok, false);
  assert.equal(validateIntegrationReply({ ...base, topic: "x".repeat(161) }).ok, false);
  assert.equal(validateIntegrationReply({ ...base, content: "x".repeat(5001) }).ok, false);
  assert.equal(validateIntegrationReply({ ...base, correlationId: {} }).ok, false);
  assert.equal(validateIntegrationReply({ ...base, correlationId: "x".repeat(101) }).ok, false);
});

test("walidator akceptuje maksymalne długości i normalizuje białe znaki", () => {
  const result = validateIntegrationReply({
    recipient: " brain ", type: " analysis_result ", topic: " t ".padEnd(162, "t"),
    content: " c ".padEnd(5002, "c"), correlationId: " i ".padEnd(102, "i")
  });
  assert.equal(result.ok, true);
  assert.equal(result.value.topic.length, 160);
  assert.equal(result.value.content.length, 5000);
  assert.equal(result.value.correlationId.length, 100);

  const normalized = validateIntegrationReply({
    recipient: " brain ", type: " analysis_result ", topic: " Ocena ", content: " Wynik ", correlationId: " "
  });
  assert.deepEqual(normalized.value, {
    recipient: "brain", type: "analysis_result", topic: "Ocena", content: "Wynik", correlationId: null
  });
});

test("walidator odrzuca nieobiektowe dane i puste pola wymagane", () => {
  for (const input of [null, [], "message", 42]) {
    assert.equal(validateIntegrationReply(input).ok, false);
  }
  const base = { recipient: "brain", type: "review_result", topic: "Temat", content: "Treść" };
  assert.equal(validateIntegrationReply({ ...base, topic: "   " }).ok, false);
  assert.equal(validateIntegrationReply({ ...base, content: "   " }).ok, false);
});

test("walidator zwraca wyłącznie pola kontraktu, ignorując dodatkowe właściwości", () => {
  const result = validateIntegrationReply({
    recipient: "brain", type: "review_result", topic: "Ocena", content: "Wynik",
    sender: "system", admin: true, ownerToken: "do-not-forward"
  });
  assert.deepEqual(result, {
    ok: true,
    value: { recipient: "brain", type: "review_result", topic: "Ocena", content: "Wynik", correlationId: null }
  });
});
