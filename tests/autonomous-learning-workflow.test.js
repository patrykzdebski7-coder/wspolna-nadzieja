import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(
  new URL("../.github/workflows/autonomous-learning.yml", import.meta.url),
  "utf8"
);

test("scheduled learning distinguishes a completed analysis from cooldown", () => {
  assert.match(workflow, /outcome="\$\(jq -r '\.status \/\/ empty'/);
  assert.match(workflow, /completed\)/);
  assert.match(workflow, /Autonomous analysis completed and its report was saved/);
  assert.match(workflow, /cooldown\)/);
  assert.match(workflow, /No new analysis was run/);
});

test("scheduled learning rejects an unknown HTTP 200 response status", () => {
  assert.match(workflow, /Unexpected HTTP 200 response status/);
  assert.match(workflow, /\$\{outcome:-missing\}/);
});

test("scheduled learning treats busy as a safe duplicate-prevention outcome", () => {
  assert.match(workflow, /\[ "\$http_status" = "409" \]/);
  assert.match(workflow, /\[ "\$outcome" = "busy" \]/);
  assert.match(workflow, /did not start a duplicate/);
});
