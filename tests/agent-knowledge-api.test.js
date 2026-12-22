import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const agent = await readFile(new URL("../agent.js", import.meta.url), "utf8");

test("knowledge ledger endpoints are owner-protected and use the dedicated evidence tables", () => {
  assert.match(agent, /app\.get\("\/api\/agent\/knowledge", requireOwner/);
  assert.match(agent, /app\.post\("\/api\/agent\/knowledge", requireOwner/);
  assert.match(agent, /app\.patch\("\/api\/agent\/knowledge\/:id\/status", requireOwner/);
  assert.match(agent, /app\.get\("\/api\/agent\/knowledge\/:id\/history", requireOwner/);
  assert.match(agent, /CREATE TABLE IF NOT EXISTS agent_knowledge_claims/);
  assert.match(agent, /CREATE TABLE IF NOT EXISTS agent_knowledge_events/);
});

test("knowledge status changes are validated, transactional and never auto-verified", () => {
  assert.match(agent, /validateKnowledgeStatusChange\(req\.body, found\.rows\[0\]\.sources\)/);
  assert.match(agent, /INSERT INTO agent_knowledge_events/);
  assert.match(agent, /INSERT INTO agent_audit\(event,task_id,details\)/);
  assert.match(agent, /await client\.query\("BEGIN"\)/);
  assert.match(agent, /await client\.query\("COMMIT"\)/);
  assert.match(agent, /isValidKnowledgeClaimId\(id\)/);
  const schemaStart = agent.indexOf("CREATE TABLE IF NOT EXISTS agent_knowledge_claims");
  const schemaEnd = agent.indexOf("CREATE INDEX IF NOT EXISTS agent_knowledge_claims_status_updated_idx", schemaStart);
  const ledgerSchema = agent.slice(schemaStart, schemaEnd);
  assert.doesNotMatch(ledgerSchema, /['"]verified['"]/);
});
