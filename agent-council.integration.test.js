import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { registerAgent } from "./agent.js";

// Integration coverage for five council roles and upstream model metadata.
test("council endpoint authenticates owner and persists council plus reciprocal learning messages", async t => {
  const previousToken = process.env.OWNER_ACCESS_TOKEN;
  process.env.OWNER_ACCESS_TOKEN = "test-owner-token";
  t.after(() => {
    if (previousToken === undefined) delete process.env.OWNER_ACCESS_TOKEN;
    else process.env.OWNER_ACCESS_TOKEN = previousToken;
  });

  const queries = [];
  const pool = {
    async query(sql, params = []) {
      const statement = String(sql);
      queries.push({ sql: statement, params });
      if (statement.includes("SELECT category,content,created_at FROM agent_memory")) {
        return { rows: [{ category: "decision", content: "Tylko robocze gałęzie." }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    }
  };

  let modelCalls = 0;
  const modelOptions = [];
  const app = express();
  app.use(express.json());
  registerAgent(app, {
    pool,
    isDbReady: () => true,
    askGroq: async (_messages, options) => { modelOptions.push(options); return "Etap " + (++modelCalls); },
    model: "test-model"
  });
  const server = app.listen(0);
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise(resolve => server.once("listening", resolve));
  const address = server.address();
  const url = "http://127.0.0.1:" + address.port + "/api/agent/council";

  const denied = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ topic: "Sprawdź projekt" })
  });
  assert.equal(denied.status, 401);
  assert.equal(modelCalls, 0);

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-owner-token": "test-owner-token"
    },
    body: JSON.stringify({ topic: "Sprawdź projekt", context: "Bez wdrożenia produkcji." })
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(modelCalls, 16);
  assert.equal(modelOptions.length, 16);
  assert.deepEqual(modelOptions.slice(6, 11), Array(5).fill({ maxTokens: 320, maxInputChars: 5200, returnMetadata: true }));
  assert.deepEqual(modelOptions.slice(11), Array(5).fill({ maxTokens: 380, maxInputChars: 6200, returnMetadata: true }));
  assert.equal(result.turns.length, 16);
  assert.equal(result.roles.length, 5);
  assert.equal(result.modelUsage.calls.length, 16);
  assert.ok(result.modelUsage.calls.every(item => item.modelVerification === "request_configured"));

  const messages = queries.filter(q => q.sql.includes("INSERT INTO agent_messages"));
  assert.equal(messages.length, 17);
  assert.ok(messages.every(q => q.params[6]));
  assert.equal(new Set(messages.map(q => q.params[6])).size, 1);
  assert.ok(queries.some(q => q.sql.includes("INSERT INTO agent_memory(source_task_id,category,content) VALUES($1,'council',$2)") && q.params[0]));
  const learningWrites = queries.filter(q => q.sql.includes("INSERT INTO agent_memory(source_task_id,category,content,verification_status)"));
  assert.equal(learningWrites.length, 5);
  assert.ok(learningWrites.every(q => q.sql.includes("'pending_review'")));
  const persistedLearning = learningWrites.map(q => JSON.parse(q.params[1]));
  assert.deepEqual(persistedLearning.map(item => item.agent), ["brain", "advisor", "engineer", "skeptic", "developer"]);
  assert.ok(persistedLearning.every(item => item.round === 2 && item.peerInformed === true));
  assert.deepEqual(persistedLearning.map(item => item.learnedFrom), [
    ["advisor", "engineer", "skeptic", "developer"],
    ["brain", "engineer", "skeptic", "developer"],
    ["brain", "advisor", "skeptic", "developer"],
    ["brain", "advisor", "engineer", "developer"],
    ["brain", "advisor", "engineer", "skeptic"]
  ]);
  assert.ok(persistedLearning.every(item => item.verification === "reflection_only_pending_source_or_test"));
  assert.ok(queries.some(q => q.sql.includes("INSERT INTO agent_council_runs") && q.params[0]));
  assert.ok(queries.some(q => q.sql.includes("UPDATE agent_council_runs SET status='completed'") && q.params[0]));
  assert.ok(queries.some(q => q.sql.includes("INSERT INTO agent_audit") && q.params[0] === "cognitive_council_completed"));

  const runsResponse = await fetch("http://127.0.0.1:" + address.port + "/api/agent/council/runs?limit=5", {
    headers: { "x-owner-token": "test-owner-token" }
  });
  assert.equal(runsResponse.status, 200);
  const runs = await runsResponse.json();
  assert.equal(runs.limit, 5);
  assert.ok(Array.isArray(runs.runs));
});
