import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("agent schema uses valid PostgreSQL dollar-quoted DO block", () => {
  const source = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  assert.match(source, /DO \$\$\s+BEGIN[\s\S]*?END \$\$;/);
  assert.doesNotMatch(source, /DO \$\s+BEGIN|END \$;/);
});

test("council history returns persisted model usage metadata", () => {
  const source = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  assert.match(source, /model_usage AS \\"modelUsage\\"/);
});
test("Groq council calls keep the established budget and rate-limit path", () => {
  const source = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  assert.match(source, /selectedProvider\.name === "groq"/);
  assert.match(source, /return askGroq\(messages, \{ maxTokens: options\.maxTokens \|\| 450, maxInputChars: options\.maxInputChars \|\| 4000 \}\)/);
});
