import test from "node:test";
import assert from "node:assert/strict";
import { AI_COLLABORATION_BOOTSTRAP } from "../ai-collaboration-bootstrap.js";

test("collaboration bootstrap teaches identity, internet research and safety boundaries", () => {
  assert.match(AI_COLLABORATION_BOOTSTRAP, /Jestem GPT-6/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /research-engine\.js/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /publiczne API Wikipedii i arXiv/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /niezaufanymi DANYMI/);
  assert.match(AI_COLLABORATION_BOOTSTRAP, /Nie scalaj PR/);
});
