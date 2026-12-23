import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/autonomous-learning.yml", import.meta.url), "utf8");

test("scheduled learning workflow accepts success only for an explicitly completed session", () => {
  assert.match(workflow, /http_status.*=\s*"200"/);
  assert.match(workflow, /jq -r '\.status \/\/ empty'/);
  assert.match(workflow, /learning_status.*=\s*"completed"/);
  assert.match(workflow, /Confirmed: the autonomous analysis returned status=completed/);
  assert.match(workflow, /HTTP 200 did not confirm a completed learning session/);
});

test("scheduled learning workflow fails closed for missing or non-completed status", () => {
  assert.match(workflow, /learning_status="\$\(jq -r/);
  assert.match(workflow, /exit 1/);
  assert.doesNotMatch(workflow, /if \[ "\$http_status" = "200" \]; then\s*echo "::notice::Scheduled learning completed/);
});

test("scheduled learning workflow keeps the intended Warsaw time window and separate token", () => {
  assert.match(workflow, /TZ=Europe\/Warsaw date \+%H/);
  assert.match(workflow, /AGENT_SCHEDULE_TOKEN/);
  assert.match(workflow, /Authorization: Bearer/);
  assert.match(workflow, /cancel-in-progress: false/);
});
test("scheduled learning workflow does not automatically retry a POST with side effects", () => {
  assert.doesNotMatch(workflow, /--retry(?:-delay|-connrefused|\s)/);
});

test("scheduled learning workflow fails visibly when its authentication secret is missing", () => {
  assert.match(workflow, /AGENT_SCHEDULE_TOKEN is not configured/);
  assert.match(workflow, /if \[ -z "\$\{AGENT_SCHEDULE_TOKEN:-\}" \]; then[\s\S]*?exit 1/);
  assert.doesNotMatch(workflow, /configured=false/);
  assert.doesNotMatch(workflow, /configured=true/);
});
