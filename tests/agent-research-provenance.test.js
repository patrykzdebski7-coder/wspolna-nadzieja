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
  assert.match(route, /INSERT INTO agent_memory\(source_task_id,category,content\) VALUES\(\$1,'research',\$2\)/);
  assert.match(route, /\[correlationId, JSON\.stringify\(memory\)/);
  assert.match(route, /public_research_completed"[\s\S]*?correlationId/);
  assert.match(route, /public_research_failed"[\s\S]*?correlationId/);
  assert.match(route, /res\.json\(\{ \.\.\.report, correlationId, savedToMemory: true \}\)/);
  assert.match(route, /error: error\.message \|\| "Nie udało się przeprowadzić badania\.", correlationId/);
});
