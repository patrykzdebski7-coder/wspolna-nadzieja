import test from "node:test";
import assert from "node:assert/strict";
import { runStructuredDebate, validateDebateTopic } from "../debate-engine.js";

test("validates debate topics and enforces a safe length limit", () => {
  assert.deepEqual(validateDebateTopic("  Czy AI powinna mieć autonomię?  "), {
    ok: true,
    topic: "Czy AI powinna mieć autonomię?"
  });
  assert.equal(validateDebateTopic("   ").ok, false);
  assert.equal(validateDebateTopic("x".repeat(5001)).ok, false);
  assert.equal(validateDebateTopic(null).ok, false);
});

test("runs a complete five-stage debate with rebuttal and evidence-based synthesis", async () => {
  const calls = [];
  const result = await runStructuredDebate({
    topic: "Czy aplikacja powinna pozwalać agentom AI samodzielnie proponować zmiany kodu?",
    context: "REPO_CONTEXT_MARKER",
    prompts: { brain: "SYSTEM MÓZGU", advisor: "SYSTEM DORADCY", moderator: "SYSTEM MODERATORA" },
    ask: async messages => {
      calls.push(messages);
      return "Odpowiedź etapu " + calls.length;
    }
  });

  assert.equal(calls.length, 5);
  assert.deepEqual(result.turns.map(turn => turn.stage), [
    "opening_position",
    "independent_rebuttal",
    "brain_rebuttal_response",
    "advisor_final_review",
    "evidence_based_synthesis"
  ]);
  assert.deepEqual(result.turns.map(turn => turn.role), [
    "brain", "advisor", "brain", "advisor", "moderator"
  ]);
  assert.match(calls[0][1].content, /REPO_CONTEXT_MARKER/);
  assert.ok(calls[0][1].content.endsWith("Czy aplikacja powinna pozwalać agentom AI samodzielnie proponować zmiany kodu?"));
  assert.ok(calls[1][1].content.endsWith("Czy aplikacja powinna pozwalać agentom AI samodzielnie proponować zmiany kodu?"));
  assert.match(calls[0][0].content, /SYSTEM MÓZGU/);
  assert.match(calls[1][0].content, /SYSTEM DORADCY/);
  assert.match(calls[4][0].content, /SYSTEM MODERATORA/);
  assert.match(calls[1][1].content, /STANOWISKO MÓZGU/);
  assert.match(calls[2][1].content, /KONTRARGUMENTY DORADCY/);
  assert.match(calls[3][1].content, /ODPOWIEDŹ MÓZGU/);
  assert.match(result.summary, /Odpowiedź etapu 5/);
  assert.match(result.note, /moderator również konfiguracji advisor/);\n  assert.match(result.note, /bez osobnych ustawień role mogą korzystać z tego samego dostawcy/);
});

test("rejects invalid topics before invoking the model", async () => {
  let calls = 0;
  await assert.rejects(
    runStructuredDebate({ topic: "", ask: async () => { calls++; return "x"; } }),
    error => error.status === 400
  );
  assert.equal(calls, 0);
});


test("passes each debate stage role to the model adapter for independent provider routing", async () => {
  const routedRoles = [];
  await runStructuredDebate({
    topic: "Czy role powinny mieć niezależnych dostawców?",
    ask: async (_messages, options) => {
      routedRoles.push(options?.role);
      return "Odpowiedź";
    }
  });
  assert.deepEqual(routedRoles, ["brain", "advisor", "brain", "advisor", "moderator"]);
});
