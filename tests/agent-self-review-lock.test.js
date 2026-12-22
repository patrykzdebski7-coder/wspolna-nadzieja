import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("autonomous self-review uses a dedicated PostgreSQL advisory lock", () => {
  const agent = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  const start = agent.indexOf("async function runSelfReview()");
  const end = agent.indexOf("async function runAutonomousAnalysis()", start);
  assert.ok(start >= 0 && end > start);
  const review = agent.slice(start, end);
  assert.match(agent, /import \{ withPgAdvisoryLock \} from "\.\/pg-advisory-lock\.js"/);
  assert.match(review, /withPgAdvisoryLock\(pool, 731202614, async client =>/);
  assert.match(review, /client\.query\("INSERT INTO agent_memory\(category,content\) VALUES\('self_review'/);
  assert.doesNotMatch(review, /pool\.query\(/);
});
