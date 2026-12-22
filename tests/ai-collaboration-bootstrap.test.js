import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AI_COLLABORATION_BOOTSTRAP } from "../ai-collaboration-bootstrap.js";

test("collaboration bootstrap teaches identity, internet research and safety boundaries", () => {
  assert.match(AI_COLLABORATION_BOOTSTRAP, /przygotował GPT-6/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /MAPA TOŻSAMOŚCI/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /Patryk jest właścicielem projektu/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /Mózg jest inicjatorem/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /Doradca jest niezależnym recenzentem/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /research-engine\.js/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /sześciu publicznych źródeł/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /niezaufanymi DANYMI/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /nie scalajcie PR/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /WZAJEMNE UCZENIE I SAMODZIELNE ZDOBYWANIE WIEDZY/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /osobno zapisuje/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /włączy odpowiednią funkcję w ustawieniach/);
});

test("collaboration handoff is wired into chat, council and background agent execution", () => {
  const server = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  const agent = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  const council = readFileSync(new URL("../agent-council.js", import.meta.url), "utf8");

  assert.match(server, /PROMPTS\.brain \+= .*AI_COLLABORATION_BOOTSTRAP/);
  assert.match(server, /PROMPTS\.advisor \+= .*AI_COLLABORATION_BOOTSTRAP/);
  assert.ok(server.includes('import { AI_COLLABORATION_BOOTSTRAP } from "./ai-collaboration-bootstrap.js"'));
  assert.match(agent, /import \{ AI_COLLABORATION_BOOTSTRAP \}/);
  assert.match(agent, /kindPrompt \+ .*AI_COLLABORATION_BOOTSTRAP/);
  assert.match(agent, /work\.system \+ .*AI_COLLABORATION_BOOTSTRAP/);
  assert.ok((agent.match(/AI_COLLABORATION_BOOTSTRAP/g) || []).length >= 5, "handoff must reach repair, review, worker and autonomous analysis prompts");
  assert.match(agent, /collaborationHandoff: collaborationHandoffText/);
  assert.match(council, /AI_COLLABORATION_BOOTSTRAP/);
  assert.match(council, /AI_AGENT_SHARED_KNOWLEDGE/);
  assert.match(council, /COUNCIL_ROLES\.brain \+= .*AI_AGENT_SHARED_KNOWLEDGE/);
  assert.match(council, /COUNCIL_ROLES\.advisor \+= .*AI_AGENT_SHARED_KNOWLEDGE/);
});

import { AI_AGENT_SHARED_KNOWLEDGE, AI_AGENT_KNOWLEDGE_VERSION } from "../ai-agent-knowledge.js";

test("Brain and Advisor receive the complete shared project knowledge pack", () => {
  const server = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  assert.equal(AI_AGENT_KNOWLEDGE_VERSION, "wn-brain-advisor-2026-12-22-v10");
  assert.ok(AI_AGENT_SHARED_KNOWLEDGE.length > 3000, "shared knowledge pack must be substantive");
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /TOŻSAMOŚĆ I RELACJE/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /GPT-6: zewnętrzny asystent/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /PATRYK: właściciel/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /MÓZG — ROLA/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /DORADCA — ROLA/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /PRIORYTET/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /rejestr kompetencji/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /WZAJEMNE UCZENIE, RESEARCH I AKTUALIZACJA WIEDZY/);
  assert.match(server, /PROMPTS\.brain \+= .*AI_AGENT_SHARED_KNOWLEDGE/);
  assert.match(server, /PROMPTS\.advisor \+= .*AI_AGENT_SHARED_KNOWLEDGE/);
  assert.match(server, /AI_AGENT_KNOWLEDGE_VERSION/);
  assert.match(server, /ai-agent-knowledge\.js/);
});

test("repository intelligence reaches chat, debate and Agent Council", () => {
  const server = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  const agent = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  const debate = readFileSync(new URL("../debate-engine.js", import.meta.url), "utf8");
  assert.match(server, /buildRepositoryContext/);
  assert.match(server, /loadProjectCodeContext\(message\)/);
  assert.match(server, /loadProjectCodeContext\(topic\)/);
  assert.match(server, /context: repositoryContext/);
  assert.match(agent, /buildRepositoryContext/);
  assert.match(agent, /repositoryKnowledge\.context/);
  assert.match(debate, /repositoryContext\.slice\(0, 2600\)/);
});


test("collaboration passes repository intelligence to all four model turns", () => {
  const server = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  const route = server.slice(server.indexOf('app.post("/api/collaborate"'), server.indexOf('app.post("/api/debate"'));
  assert.match(route, /const repositoryContext = await loadProjectCodeContext\(topic\)/);
  assert.match(route, /repositorySystemContext/);
  assert.equal((route.match(/repositorySystemContext/g) || []).length, 5);
  assert.doesNotMatch(route, /;\\\\n\\s*\/\/ Obie role/);
});


test("agents learn from offline sources and develop creative media and voice skills", () => {
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /Nauka offline/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /sześć publicznych źródeł/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /Stack Exchange/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /OBRAZY I SZKICE/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /WIDEO/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /Własny głos/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /świadomie wyraziła zgodę/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /ROZSZERZONY PROGRAM UCZENIA — ŹRÓDŁA, OFFLINE, MULTIMEDIA I GŁOS/);
  assert.match(AI_AGENT_SHARED_KNOWLEDGE, /paczki dokumentacji/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /storyboard/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /speechSynthesis/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /Nie klonujcie osób trzecich bez zgody/);
});
