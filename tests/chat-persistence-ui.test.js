import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

test("chat explicitly warns when the server does not confirm durable history persistence", () => {
  assert.match(app, /chat\.database = data\.database === true/);
  assert.match(app, /if \(!chat\.database\)\s*\{/);
  assert.match(app, /setAttribute\("role", "status"\)/);
  assert.match(app, /zapis trwałej historii na serwerze nie został potwierdzony/);
  assert.match(app, /zachowana lokalnie na tym urządzeniu/);
});

test("chat persistence warning does not discard the successful AI answer", () => {
  const answerIndex = app.indexOf('chat.history.push({ role: "assistant", content: data.answer });');
  const warningIndex = app.indexOf('if (!chat.database)', answerIndex);
  assert.ok(answerIndex >= 0 && warningIndex > answerIndex);
  assert.match(app.slice(answerIndex, warningIndex), /saveChats\(\)/);
});
