import test from "node:test";
import assert from "node:assert/strict";
import { runCognitiveCouncil, validateCouncilInput, COUNCIL_ROLES } from "./agent-council.js";

test("validates council topic and bounded context", () => {
  assert.equal(validateCouncilInput({ topic: "  Plan  " }).value.topic, "Plan");
  assert.equal(validateCouncilInput({ topic: "" }).ok, false);
  assert.equal(validateCouncilInput({ topic: "x".repeat(5001) }).ok, false);
  assert.equal(validateCouncilInput({ topic: "Plan", context: "x".repeat(12001) }).ok, false);
});

test("defines genuinely distinct cognitive responsibilities", () => {
  assert.match(COUNCIL_ROLES.brain, /inicjator/i);
  assert.match(COUNCIL_ROLES.advisor, /niezależny recenzent/i);
  assert.match(COUNCIL_ROLES.engineer, /wykonalności/i);
  assert.match(COUNCIL_ROLES.skeptic, /falsyfikator/i);
  assert.notEqual(COUNCIL_ROLES.brain, COUNCIL_ROLES.advisor);
  assert.notEqual(COUNCIL_ROLES.advisor, COUNCIL_ROLES.engineer);
});

test("requires source traceability and forbids invented citations", () => {
  for (const role of Object.values(COUNCIL_ROLES)) {
    assert.match(role, /dokładne tytuły i adresy URL/i);
    assert.match(role, /Nigdy nie twórz cytowań ani adresów/i);
    assert.match(role, /brak źródła/i);
  }
});

test("runs analysis, critique, feasibility review, evidence audit and synthesis", async () => {
  const calls = [];
  const messages = [];
  const result = await runCognitiveCouncil({
    topic: "Jak bezpiecznie rozwijać aplikację?",
    context: "Produkcja pozostaje chroniona.",
    memory: [{ category: "decision", content: "Zmiany tylko na roboczych gałęziach." }],
    onTurn: async message => messages.push(message),
    correlationId: "test-correlation",
    ask: async promptMessages => {
      calls.push(promptMessages);
      return "Odpowiedź etapu " + calls.length;
    }
  });
  assert.equal(calls.length, 5);
  assert.deepEqual(result.roles, ["brain", "advisor", "engineer", "skeptic"]);
  assert.equal(result.turns.length, 5);
  assert.equal(result.summary, "Odpowiedź etapu 5");
  assert.equal(result.correlationId, "test-correlation");
  assert.equal(messages.length, 7);
  assert.deepEqual(messages.map(message => message.sender), ["brain", "advisor", "brain", "engineer", "brain", "skeptic", "brain"]);
  assert.ok(messages.every(message => message.correlationId === "test-correlation"));
  assert.match(calls[1][0].content, /niezależny recenzent/i);
  assert.match(calls[2][0].content, /wykonalności/i);
  assert.match(calls[3][1].content, /RECENZJA DORADCY/);
  assert.match(calls[3][0].content, /falsyfikator/i);
  assert.match(calls[3][1].content, /OCENA INŻYNIERA/);
  assert.match(calls[4][1].content, /AUDYT SCEPTYKA/);
  assert.match(calls[4][1].content, /dokładne źródło z dostarczonej listy/i);
  assert.match(calls[4][1].content, /Do niezależnej weryfikacji/i);
  assert.match(result.execution, /Nie uruchomiono kodu/);
});

test("rejects a missing model adapter", async () => {
  await assert.rejects(() => runCognitiveCouncil({ topic: "Test" }), /Brak funkcji modelu/);
});
