import test from "node:test";
import assert from "node:assert/strict";
import { limitGroqMessages } from "../groq-prompt-budget.js";

test("keeps all system instructions and the current user request within budget", () => {
  const messages = [
    { role: "system", content: "S".repeat(300) },
    { role: "user", content: "old history ".repeat(30) },
    { role: "assistant", content: "old answer ".repeat(30) },
    { role: "user", content: "CURRENT REQUEST" }
  ];
  const result = limitGroqMessages(messages, 500);
  assert.ok(result.reduce((sum, item) => sum + item.content.length, 0) <= 500);
  assert.ok(result.some((item) => item.role === "system" && item.content.startsWith("S")));
  assert.ok(result.some((item) => item.role === "user" && item.content.endsWith("CURRENT REQUEST")));
});

test("drops older optional context before newer optional context", () => {
  const result = limitGroqMessages([
    { role: "system", content: "SYS" },
    { role: "user", content: "old".repeat(20) },
    { role: "assistant", content: "new".repeat(20) },
    { role: "user", content: "question" }
  ], 40);
  const text = result.map((item) => item.content).join("|");
  assert.ok(text.includes("question"));
  assert.ok(text.includes("new"));
  assert.ok(!text.includes("old"));
});

test("returns an empty list for invalid input", () => {
  assert.deepEqual(limitGroqMessages(null), []);
});
