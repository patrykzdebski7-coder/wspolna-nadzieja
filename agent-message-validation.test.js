import test from "node:test";
import assert from "node:assert/strict";
import { validateAgentMessage } from "./agent-message-validation.js";

const valid = {
  sender: "brain",
  recipient: "advisor",
  type: "review_request",
  topic: "Ocena propozycji",
  content: "Sprawdź ryzyka i kontrargumenty."
};

test("accepts a valid module message and normalizes whitespace", () => {
  const result = validateAgentMessage({ ...valid, topic: "  Temat  ", content: "  Treść  " });
  assert.equal(result.ok, true);
  assert.equal(result.value.topic, "Temat");
  assert.equal(result.value.content, "Treść");
});

test("rejects unknown modules and self-messaging", () => {
  assert.equal(validateAgentMessage({ ...valid, sender: "root" }).ok, false);
  assert.equal(validateAgentMessage({ ...valid, recipient: "brain" }).ok, false);
});

test("rejects unknown message types and oversized content", () => {
  assert.equal(validateAgentMessage({ ...valid, type: "execute_shell" }).ok, false);
  assert.equal(validateAgentMessage({ ...valid, content: "x".repeat(5001) }).ok, false);
});

test("rejects missing fields and invalid correlation identifiers", () => {
  assert.equal(validateAgentMessage({ ...valid, topic: "" }).ok, false);
  assert.equal(validateAgentMessage({ ...valid, correlationId: 7 }).ok, false);
  assert.equal(validateAgentMessage({ ...valid, correlationId: "x".repeat(101) }).ok, false);
});

test("accepts peer-learning revision messages", () => {
  const result = validateAgentMessage({ ...valid, type: "learning_revision" });
  assert.equal(result.ok, true);
  assert.equal(result.value.type, "learning_revision");
});

test("accepts the skeptic as a sender and recipient", () => {
  const fromSkeptic = validateAgentMessage({ ...valid, sender: "skeptic", recipient: "brain" });
  const toSkeptic = validateAgentMessage({ ...valid, sender: "brain", recipient: "skeptic" });
  assert.equal(fromSkeptic.ok, true);
  assert.equal(toSkeptic.ok, true);
});
