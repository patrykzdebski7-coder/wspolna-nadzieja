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
  assert.notEqual(COUNCIL_ROLES.brain, COUNCIL_ROLES.advisor);
  assert.notEqual(COUNCIL_ROLES.advisor, COUNCIL_ROLES.engineer);
});

test("runs independent analysis, critique, feasibility review and synthesis", async () => {
  const calls = [];
  const result = await runCognitiveCouncil({
    topic: "Jak bezpiecznie rozwijać aplikację?",
    context: "Produkcja pozostaje chroniona.",
    memory: [{ category: "decision", content: "Zmiany tylko na roboczych gałęziach." }],
    ask: async messages => {
      calls.push(messages);
      return "Odpowiedź etapu " + calls.length;
    }
  });
  assert.equal(calls.length, 4);
  assert.deepEqual(result.roles, ["brain", "advisor", "engineer"]);
  assert.equal(result.turns.length, 4);
  assert.equal(result.summary, "Odpowiedź etapu 4");
  assert.match(calls[1][0].content, /niezależny recenzent/i);
  assert.match(calls[2][0].content, /wykonalności/i);
  assert.match(calls[3][1].content, /RECENZJA DORADCY/);
  assert.match(result.execution, /Nie uruchomiono kodu/);
});

test("rejects a missing model adapter", async () => {
  await assert.rejects(() => runCognitiveCouncil({ topic: "Test" }), /Brak funkcji modelu/);
});
