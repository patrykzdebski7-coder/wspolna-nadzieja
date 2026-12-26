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

test("server history restore does not overwrite local messages changed during the request", () => {
  const start = app.indexOf("async function restoreServerHistory()");
  const end = app.indexOf("renderHistory();\n  restoreServerHistory();", start);
  assert.ok(start >= 0 && end > start);
  const restore = app.slice(start, end);
  assert.match(restore, /const localSnapshot = JSON\.stringify\(chat\.history\)/);
  assert.match(restore, /const localHistoryUnchanged = JSON\.stringify\(chat\.history\) === localSnapshot/);
  assert.match(restore, /if \(localHistoryUnchanged && data\.database && data\.role === name/);
  assert.match(restore, /data\.history\.length >= chat\.history\.length/);
  assert.ok(app.includes("function archiveCurrentChat"), "Brak archiwizacji rozmowy przed rozpoczęciem nowej");
  assert.ok(app.includes("function startNewChat"), "Brak bezpiecznego rozpoczynania nowej rozmowy");
  assert.ok(app.includes('/api/conversations/'), "Archiwum nie odświeża historii z PostgreSQL");
  assert.ok(app.includes('document.querySelector("#newChat")'), "Brak obsługi przycisku nowej rozmowy");
  assert.ok(app.includes('document.querySelector("#chatArchive")'), "Brak obsługi archiwum rozmów");
});
