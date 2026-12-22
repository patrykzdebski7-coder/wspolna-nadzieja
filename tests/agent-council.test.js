import test from "node:test";
import assert from "node:assert/strict";
import { runCognitiveCouncil } from "../agent-council.js";

test("engineer handoff uses real line breaks between brain and advisor reviews", async () => {
  const events = [];
  let call = 0;
  await runCognitiveCouncil({
    topic: "Sprawdzenie przekazania analizy",
    ask: async () => {
      call += 1;
      return ["Analiza mózgu", "Recenzja doradcy", "Ocena inżyniera", "Audyt sceptyka", "Synteza", "Czego nauczył się Mózg", "Czego nauczył się Doradca", "Czego nauczył się Inżynier", "Czego nauczył się Sceptyk"][call - 1];
    },
    onTurn: async event => events.push(event)
  });

  const handoff = events.find(event => event.stage === "feasibility_request");
  assert.ok(handoff, "engineer handoff event should be emitted");
  assert.match(handoff.content, /ANALIZA MÓZGU:\nAnaliza mózgu/);
  assert.match(handoff.content, /RECENZJA DORADCY:\nRecenzja doradcy/);
  assert.doesNotMatch(handoff.content, /ANALIZA MÓZGU:\\n/);
  assert.doesNotMatch(handoff.content, /RECENZJA DORADCY:\\n/);
});


test("Brain and Advisor exchange lessons after debate and return separate learning records", async () => {
  const events = [];
  const replies = ["brain", "advisor", "brain replied to advisor", "advisor replied to brain", "engineer", "skeptic", "engineer replied to skeptic", "skeptic reviewed engineer reply", "synthesis", "brain learned from critique", "advisor updated after synthesis", "engineer learned from review", "skeptic improved audit"];
  let calls = 0;
  const result = await runCognitiveCouncil({
    topic: "Uczenie wzajemne",
    ask: async messages => {
      calls += 1;
      assert.ok(messages.some(message => String(message.content).includes("MATERIAŁ DO NAUKI") || String(message.content).includes("NAUKI DORADCY")) || calls <= 9);
      return replies[calls - 1];
    },
    onTurn: async event => events.push(event)
  });
  assert.equal(calls, 13, "four dialogue replies and four separate learning reflections must run after initial reviews");
  assert.deepEqual(result.learningExchange.map(item => item.agent), ["brain", "advisor", "engineer", "skeptic"]);
  assert.match(result.learningExchange[0].learned, /brain learned/);
  assert.match(result.learningExchange[1].learned, /advisor updated/);
  assert.match(result.learningExchange[2].learned, /engineer learned/);
  assert.match(result.learningExchange[3].learned, /skeptic improved/);
  assert.equal(result.turns.filter(turn => turn.stage === "mutual_learning").length, 4);
  assert.equal(events.filter(event => event.stage === "mutual_learning").length, 4);
});


test("all four council roles receive the explicit GPT-6 handoff and shared work agreement", async () => {
  const systemPrompts = [];
  await runCognitiveCouncil({
    topic: "Kontrola przekazania wiedzy",
    ask: async messages => {
      const system = messages.find(message => message.role === "system");
      if (system) systemPrompts.push(String(system.content || ""));
      return "Odpowiedź testowa";
    }
  });
  const firstFour = systemPrompts.slice(0, 4);
  assert.equal(firstFour.length, 4);
  for (const prompt of firstFour) {
    assert.match(prompt, /AKTUALNE PRZEKAZANIE PRACY OD GPT-6/);
    assert.match(prompt, /PODZIAŁ OBOWIĄZKÓW/);
    assert.match(prompt, /ZASADA UCZENIA SIĘ OD GPT-6 I OD SIEBIE/);
  }
});
