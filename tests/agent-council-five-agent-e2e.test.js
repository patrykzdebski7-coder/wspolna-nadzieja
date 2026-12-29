import test from "node:test";
import assert from "node:assert/strict";
import { runCognitiveCouncil } from "../agent-council.js";

const AGENTS = ["brain", "advisor", "engineer", "skeptic", "developer"];

test("five-agent end-to-end dialogue delivers every peer lesson and records the complete message chain", async () => {
  const calls = [];
  const messages = [];
  const result = await runCognitiveCouncil({
    topic: "Prove five-agent message exchange",
    context: "Use unique response markers so delivery can be verified.",
    correlationId: "five-agent-e2e-proof",
    deepDialogue: true,
    ask: async prompt => {
      const index = calls.length;
      calls.push(prompt);
      return "AGENT_OUTPUT_" + index;
    },
    onTurn: async envelope => {
      messages.push(structuredClone(envelope));
    }
  });

  assert.equal(calls.length, 20, "five-role debate, reciprocal dialogue, learning and peer revision must all execute");
  assert.equal(result.turns.length, 20);
  assert.deepEqual(result.roles, AGENTS);
  assert.equal(result.learningExchange.length, 5);
  assert.deepEqual(result.learningExchange.map(item => item.agent), AGENTS);

  // The five second-round calls must each receive the four other agents'
  // actual first-round learning outputs, not merely role labels or IDs.
  const firstRoundLearning = calls.slice(10, 15).map((_, index) => "AGENT_OUTPUT_" + (10 + index));
  for (let index = 0; index < AGENTS.length; index += 1) {
    const prompt = calls[15 + index].map(message => message.content || "").join("\n");
    assert.match(prompt, new RegExp("DRUGA RUNDA"));
    assert.match(prompt, new RegExp("AGENT_OUTPUT_" + (10 + index)), "agent must receive its own first-round lesson");
    for (let peerIndex = 0; peerIndex < AGENTS.length; peerIndex += 1) {
      if (peerIndex === index) continue;
      assert.ok(
        prompt.includes(firstRoundLearning[peerIndex]),
        AGENTS[index] + " did not receive " + AGENTS[peerIndex] + "'s actual first-round learning output"
      );
    }
  }

  assert.equal(messages.length, 21, "every debate, learning and peer-teaching event must be emitted");
  assert.equal(new Set(messages.map(message => message.messageId)).size, messages.length);
  assert.ok(messages.every(message => message.correlationId === "five-agent-e2e-proof"));
  const participants = new Set(messages.map(message => message.sender));
  for (const agent of AGENTS) assert.ok(participants.has(agent), "missing emitted message from " + agent);

  const peerMessages = messages.filter(message => message.stage === "peer_teaching");
  assert.equal(peerMessages.length, 5);
  assert.deepEqual(peerMessages.map(message => message.sender), AGENTS);
  assert.ok(peerMessages.every(message => message.recipient === "council" && message.messageType === "learning_revision"));
  assert.equal(peerMessages[0].replyTo, null);
  for (let index = 1; index < peerMessages.length; index += 1) {
    assert.equal(peerMessages[index].replyTo, peerMessages[index - 1].messageId, "peer teaching transcript must preserve its parent chain");
  }

  for (const item of result.learningExchange) {
    assert.equal(item.round, 2);
    assert.equal(item.peerInformed, true);
    assert.deepEqual(item.learnedFrom, AGENTS.filter(agent => agent !== item.agent));
  }
});
