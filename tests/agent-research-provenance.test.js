import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const agent = await readFile(new URL("../agent.js", import.meta.url), "utf8");

test("research memory, API response and audit events share a correlation ID", () => {
  const start = agent.indexOf('app.post("/api/agent/research"');
  const end = agent.indexOf('app.get("/api/agent/identity"', start);
  assert.ok(start >= 0 && end > start, "research route must exist");
  const route = agent.slice(start, end);
  assert.match(route, /const correlationId = crypto\.randomUUID\(\)/);
  assert.match(review, /INSERT INTO agent_memory\(source_task_id,category,content,verification_status\) VALUES\(\$1,'self_review',\$2,'pending_review'\)/);
  assert.match(route, /\[correlationId, JSON\.stringify\(memory\)/);
  assert.match(route, /public_research_completed"[\s\S]*?correlationId/);
  assert.match(route, /public_research_failed"[\s\S]*?correlationId/);
  assert.match(route, /res\.json\(\{ \.\.\.report, correlationId, savedToMemory: true \}\)/);
  assert.match(route, /error: error\.message \|\| "Nie udało się przeprowadzić badania\.", correlationId/);
});

test("autonomous research and self-review memory retain their correlation provenance", () => {
  const reviewStart = agent.indexOf("async function runSelfReview()");
  const reviewEnd = agent.indexOf("async function runAutonomousAnalysis()", reviewStart);
  assert.ok(reviewStart >= 0 && reviewEnd > reviewStart, "self-review function must exist");
  const review = agent.slice(reviewStart, reviewEnd);
  assert.match(review, /const correlationId = crypto\.randomUUID\(\)/);
  assert.match(review, /INSERT INTO agent_memory\(source_task_id,category,content\) VALUES\(\$1,'self_review',\$2\)/);
  assert.match(review, /self_review_completed", null, \{ correlationId \}/);

  const analysisStart = agent.indexOf("async function runAutonomousAnalysis()");
  const analysisEnd = agent.indexOf("async function runAutonomousPortfolio()", analysisStart);
  assert.ok(analysisStart >= 0 && analysisEnd > analysisStart, "autonomous analysis function must exist");
  const analysis = agent.slice(analysisStart, analysisEnd);
  assert.match(analysis, /INSERT INTO agent_memory\(source_task_id,category,content\) VALUES\(\$1,'research',\$2\)/);
  assert.match(analysis, /INSERT INTO agent_memory\(source_task_id,category,content\) SELECT \$1,'research',\$2 WHERE NOT EXISTS/);
  assert.match(analysis, /\[correlationId, record, "%"/);
  assert.match(analysis, /autonomous_public_research_completed"[\s\S]*?correlationId/);
});

test("autonomous innovation and business memory share provenance with lifecycle audits", () => {
  const start = agent.indexOf("async function runAutonomousPortfolio()");
  const end = agent.indexOf('app.post("/api/agent/scheduled-learning"', start);
  assert.ok(start >= 0 && end > start, "autonomous workstream function must exist");
  const workstreams = agent.slice(start, end);
  assert.match(workstreams, /INSERT INTO agent_memory\(source_task_id,category,content\) VALUES\(\$1,\$2,\$3\) RETURNING id/);
  assert.match(workstreams, /\[correlationId, work\.category, JSON\.stringify/);
  assert.match(workstreams, /autonomous_workstream_started"[\s\S]*?correlationId/);
  assert.match(workstreams, /autonomous_workstream_completed"[\s\S]*?correlationId/);
  assert.match(workstreams, /autonomous_workstream_failed"[\s\S]*?correlationId/);
});
