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
      return ["Analiza mózgu", "Recenzja doradcy", "Ocena inżyniera", "Audyt sceptyka", "Synteza"][call - 1];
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
