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
  assert.match(COUNCIL_ROLES.developer, /architekt rozwiązań/i);
  assert.notEqual(COUNCIL_ROLES.brain, COUNCIL_ROLES.advisor);
  assert.notEqual(COUNCIL_ROLES.advisor, COUNCIL_ROLES.engineer);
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
  assert.equal(calls.length, 16);
  assert.deepEqual(result.roles, ["brain", "advisor", "engineer", "skeptic", "developer"]);
  assert.equal(result.turns.length, 16);
  assert.equal(result.summary, "Odpowiedź etapu 6");
  assert.equal(result.correlationId, "test-correlation");
  assert.equal(messages.length, 19);
  assert.deepEqual(messages.map(message => message.sender), ["brain", "advisor", "engineer", "skeptic", "developer", "brain", "brain", "advisor", "engineer", "skeptic", "developer", "brain", "advisor", "engineer", "skeptic", "developer", "brain", "advisor", "engineer"]);
  assert.ok(messages.every(message => message.correlationId === "test-correlation"));
  assert.match(calls[1][0].content, /niezależny recenzent/i);
  assert.match(calls[2][0].content, /wykonalności/i);
  assert.match(calls[3][1].content, /RECENZJA DORADCY/);
  assert.match(calls[3][0].content, /falsyfikator/i);
  assert.match(calls[3][1].content, /OCENA INŻYNIERA/);
  assert.match(calls[4][0].content, /AI DEVELOPER/);
  assert.match(calls[5][1].content, /PRZEGLĄD AI DEVELOPERA/);
  for (const prompt of calls.slice(6, 11)) {
    assert.match(prompt[0].content, /mierzalne kryterium|lekcje|refleksji/i);
  }
  assert.match(calls[10][0].content, /AI DEVELOPER/);
  assert.match(result.execution, /Nie uruchomiono kodu/);
  assert.deepEqual(result.learningExchange.map(item => item.agent), ["brain", "advisor", "engineer", "skeptic", "developer"]);
  assert.equal(result.turns.filter(turn => turn.stage === "peer_teaching").length, 5);
  for (const prompt of calls.slice(11, 16)) assert.match(prompt[1].content, /LEKCJA (BRAIN|ADVISOR|ENGINEER|SKEPTIC|DEVELOPER)/);
});

test("deep dialogue also completes the five-agent peer teaching round", async () => {
  const calls = [];
  const messages = [];
  const result = await runCognitiveCouncil({
    topic: "Sprawdzenie rozszerzonej Rady",
    deepDialogue: true,
    ask: async prompt => {
      calls.push(prompt);
      return "Etap " + calls.length;
    },
    onTurn: async message => messages.push(message)
  });
  assert.equal(calls.length, 20);
  assert.equal(result.turns.length, 20);
  assert.equal(result.turns.filter(turn => turn.stage === "peer_teaching").length, 5);
  assert.equal(result.learningExchange.length, 5);
  assert.equal(messages.length, 23);
  const peerMessages = messages.slice(-5);
  assert.deepEqual(peerMessages.map(message => message.sender), ["brain", "advisor", "engineer", "skeptic", "developer"]);
  assert.equal(peerMessages[0].replyTo, null);
  for (let index = 1; index < peerMessages.length; index++) {
    assert.equal(peerMessages[index].replyTo, peerMessages[index - 1].messageId);
  }
});

test("rejects a missing model adapter", async () => {
  await assert.rejects(() => runCognitiveCouncil({ topic: "Test" }), /Brak funkcji modelu/);
});
