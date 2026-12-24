import test from "node:test";
import assert from "node:assert/strict";
import { runCognitiveCouncil } from "../agent-council.js";

test("opt-in deep dialogue records reciprocal replies with an intact parent chain", async () => {
  const calls = [];
  const messages = [];
  const result = await runCognitiveCouncil({
    topic: "Jak poprawić niezawodność Mózgu?",
    context: "Zmiany pozostają na gałęziach roboczych.",
    correlationId: "deep-dialogue-test",
    deepDialogue: true,
    ask: async prompt => {
      calls.push(prompt);
      return "Etap " + calls.length;
    },
    onTurn: async message => messages.push(message)
  });

  assert.equal(calls.length, 20, "deep dialogue adds four reciprocal calls to the 16-call five-role baseline");
  assert.equal(result.turns.length, 20);
  assert.deepEqual(
    result.turns.filter(turn => ["reply_to_advisor", "reply_to_brain", "reply_to_skeptic", "reply_to_engineer"].includes(turn.stage))
      .map(turn => turn.stage),
    ["reply_to_advisor", "reply_to_brain", "reply_to_skeptic", "reply_to_engineer"]
  );

  assert.equal(messages.length, 21);
  assert.equal(new Set(messages.map(message => message.messageId)).size, messages.length);
  assert.ok(messages.every(message => message.correlationId === "deep-dialogue-test"));

  // Brain ↔ Advisor: each reply must point to the message it answers.
  assert.equal(messages[0].sender, "brain");
  assert.equal(messages[0].replyTo, null);
  assert.equal(messages[1].stage, "feasibility_request");
  assert.equal(messages[1].replyTo, messages[0].messageId);
  assert.equal(messages[2].sender, "advisor");
  assert.equal(messages[2].replyTo, messages[0].messageId);
  assert.equal(messages[6].sender, "brain");
  assert.equal(messages[6].replyTo, messages[2].messageId);
  assert.equal(messages[7].sender, "advisor");
  assert.equal(messages[7].replyTo, messages[6].messageId);

  // Engineer ↔ Skeptic: the second reciprocal exchange keeps the same chain.
  assert.equal(messages[4].sender, "skeptic");
  assert.equal(messages[8].sender, "engineer");
  assert.equal(messages[8].replyTo, messages[4].messageId);
  assert.equal(messages[9].sender, "skeptic");
  assert.equal(messages[9].replyTo, messages[8].messageId);
  assert.equal(messages[10].replyTo, messages[9].messageId);

  // The four peer-teaching messages form their own explicit reply chain.
  assert.equal(messages[16].stage, "peer_teaching");
  assert.equal(messages[16].replyTo, null);
  for (let index = 17; index < 21; index += 1) {
    assert.equal(messages[index].stage, "peer_teaching");
    assert.equal(messages[index].replyTo, messages[index - 1].messageId);
  }

  assert.doesNotMatch(calls[2][1].content, /WIADOMOŚĆ DORADCY/);
  assert.match(calls[5][1].content, /WIADOMOŚĆ DORADCY/);
  assert.match(calls[6][1].content, /ODPOWIEDŹ MÓZGU/);
  assert.match(calls[7][1].content, /AUDYT SCEPTYKA/);
  assert.match(calls[8][1].content, /ODPOWIEDŹ INŻYNIERA/);
});

test("deep dialogue remains opt-in", async () => {
  const calls = [];
  const messages = [];
  const result = await runCognitiveCouncil({
    topic: "Kontrola domyślnego trybu",
    ask: async () => {
      calls.push(true);
      return "Odpowiedź";
    },
    onTurn: async message => messages.push(message)
  });
  assert.equal(calls.length, 16);
  assert.equal(result.turns.length, 16);
  assert.equal(messages.length, 17);
  assert.ok(!result.turns.some(turn => ["reply_to_advisor", "reply_to_brain", "reply_to_skeptic", "reply_to_engineer"].includes(turn.stage)));
});
