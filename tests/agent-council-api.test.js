import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const agent = await readFile(new URL("../agent.js", import.meta.url), "utf8");

test("council API passes only the validated opt-in dialogue flag", () => {
  assert.match(agent, /deepDialogue: validation\.value\.deepDialogue/);
  assert.match(agent, /ALTER TABLE agent_messages ADD COLUMN IF NOT EXISTS reply_to TEXT/);
});

test("council message persistence stores stable message IDs and reply references", () => {
  assert.match(agent, /message\.messageId \|\| crypto\.randomUUID\(\)/);
  assert.match(agent, /message\.replyTo \|\| null/);
  assert.match(agent, /reply_to AS "replyTo"/);
  assert.match(agent, /correlation_id,reply_to\)/);
});
