import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const agent = await readFile(new URL("../agent.js", import.meta.url), "utf8");
const routeStart = agent.indexOf('app.post("/api/agent/scheduled-learning"');
const routeEnd = agent.indexOf("async function tick()", routeStart);
const route = agent.slice(routeStart, routeEnd);

test("scheduled learning endpoint requires a separate bearer secret and constant-time comparison", () => {
  assert.ok(routeStart >= 0);
  assert.match(route, /AGENT_SCHEDULE_TOKEN/);
  assert.match(route, /authorization\.match\(\/\^Bearer\\s\+/);
  assert.match(route, /safeEqual\(supplied, scheduleToken\)/);
  assert.match(route, /status\(503\)/);
  assert.match(route, /status\(401\)/);
});

test("scheduled learning is rate-limited and delegates only to the analysis-only runner", () => {
  assert.match(route, /scheduledLearningLastRequestAt/);
  assert.match(route, /60_000/);
  assert.match(route, /await ensureSchema\(\)/);
  assert.match(route, /await runAutonomousAnalysis\(\)/);
  assert.doesNotMatch(route, /\b(runAgentTaskBatch|processOneTask|applyRepairOperations)\s*\(/);
});

test("scheduled analysis reports disabled, busy and completed outcomes", () => {
  const runnerStart = agent.lastIndexOf("async function runAutonomousAnalysis()");
  const runnerEnd = agent.indexOf("async function runAutonomousPortfolio()", runnerStart);
  const runner = agent.slice(runnerStart, runnerEnd);
  assert.match(runner, /status: "busy"/);
  assert.match(runner, /status: "disabled"/);
  assert.match(runner, /status: "cooldown"/);
  assert.match(runner, /status: "completed"/);
});


test("autonomous analysis persists its cooldown marker before external research and context loading", () => {
  const runnerStart = agent.lastIndexOf("async function runAutonomousAnalysis()");
  const runnerEnd = agent.indexOf("async function runAutonomousPortfolio()", runnerStart);
  const runner = agent.slice(runnerStart, runnerEnd);
  const marker = runner.indexOf("INSERT INTO agent_memory(source_task_id,category,content) VALUES($1,'autonomous_analysis',$2)");
  const research = runner.indexOf("researchPublicSources(topic)");
  const context = runner.indexOf("loadRepositorySnapshot()");
  assert.ok(marker >= 0, "attempt marker must be persisted");
  assert.ok(research > marker, "external research must happen after the attempt marker");
  assert.ok(context > marker, "repository context loading must happen after the attempt marker");
});

test("early research and context failures are caught and durably marked failed", () => {
  const runnerStart = agent.lastIndexOf("async function runAutonomousAnalysis()");
  const runnerEnd = agent.indexOf("async function runAutonomousPortfolio()", runnerStart);
  const runner = agent.slice(runnerStart, runnerEnd);
  const marker = runner.indexOf("const memoryId = attempt.rows[0].id;");
  const guard = runner.indexOf("try {", marker);
  const audit = runner.indexOf('audit("autonomous_analysis_started"');
  const research = runner.indexOf("researchPublicSources(topic)");
  const catchBlock = runner.indexOf("catch (error)", research);
  assert.ok(guard > marker && guard < audit && audit < research);
  assert.ok(catchBlock > research);
  assert.match(runner.slice(catchBlock), /UPDATE agent_memory SET content=\$2 WHERE id=\$1/);
  assert.match(runner.slice(catchBlock), /autonomous_analysis_failed/);
});
