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

test("reserves space for the latest user request even when system context is oversized", () => {
  const request = "CURRENT_REQUEST_MUST_SURVIVE";
  const result = limitGroqMessages([
    { role: "system", content: "S".repeat(12000) },
    { role: "user", content: "old history ".repeat(100) },
    { role: "assistant", content: "old answer ".repeat(100) },
    { role: "user", content: request }
  ], 6000);
  assert.ok(result.reduce((sum, item) => sum + item.content.length, 0) <= 6000);
  assert.ok(result.some((item) => item.role === "user" && item.content.includes(request)));
  assert.ok(result.some((item) => item.role === "system"));
});

test("keeps the most recent request suffix when the request itself is oversized", () => {
  const result = limitGroqMessages([
    { role: "system", content: "SYS" },
    { role: "user", content: "X".repeat(10000) + "FINAL_WORDS" }
  ], 1000);
  assert.ok(result.reduce((sum, item) => sum + item.content.length, 0) <= 1000);
  assert.ok(result.some((item) => item.role === "user" && item.content.endsWith("FINAL_WORDS")));
});

test("server applies the same 6000-character input budget explicitly", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../server.js", import.meta.url), "utf8");
  assert.match(source, /async function askGroqNow\([\s\S]*?maxInputChars = 6000/);
  assert.match(source, /limitGroqMessages\([\s\S]*?\],\s*maxInputChars\s*\)/);
  assert.doesNotMatch(source, /limitGroqMessages\([\s\S]*?\],\s*15000\s*\)/);
});

test("server preserves a readable 413 response for oversized Groq payloads", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../server.js", import.meta.url), "utf8");
  assert.match(source, /response\.status === 413[\s\S]*?error\.status = response\.status === 429 \? 429 : response\.status === 413 \? 413 : 502/);
});

test("preserves the tail of oversized system context for appended repository intelligence", () => {
  const result = limitGroqMessages([
    { role: "system", content: "CORE_INSTRUCTIONS_START " + "X".repeat(12000) + " REPOSITORY_CONTEXT_END" },
    { role: "user", content: "Inspect this repository." }
  ], 6000);
  const system = result.find((item) => item.role === "system")?.content || "";
  assert.ok(system.startsWith("CORE_INSTRUCTIONS_START"));
  assert.ok(system.endsWith("REPOSITORY_CONTEXT_END"));
  assert.ok(system.includes("[…]"));
  assert.ok(result.reduce((sum, item) => sum + item.content.length, 0) <= 6000);
});

test("bounds all four collaboration turns to a safer TPM budget", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../server.js", import.meta.url), "utf8");
  const start = source.indexOf('app.post("/api/collaborate"');
  const end = source.indexOf('app.post("/api/debate"', start);
  assert.ok(start >= 0 && end > start);
  const collaborate = source.slice(start, end);
  assert.equal((collaborate.match(/maxTokens: 500, maxInputChars: 4000/g) || []).length, 4);
  assert.equal((collaborate.match(/await askGroq\(/g) || []).length, 4);
});

test("bounds structured debate turns to a safer TPM budget", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../server.js", import.meta.url), "utf8");
  const start = source.indexOf('app.post("/api/debate"');
  const end = source.indexOf('const ENTREPRENEUR_PROMPT', start);
  assert.ok(start >= 0 && end > start);
  const debate = source.slice(start, end);
  assert.match(debate, /ask:\s*async\s*\(messages,\s*options\s*=\s*\{\}\)\s*=>/);
  assert.match(debate, /chatModelRouter\.ask\(/);
  assert.match(debate, /return askGroq\(messages,\s*\{\s*maxTokens:\s*400,\s*maxInputChars:\s*4000\s*\}\)/);
  assert.match(debate, /AI_MODEL_\$\{String\(providerRole\)\.toUpperCase\(\)\}_PROVIDER/);
  assert.match(debate, /options\.role === "moderator" \? "advisor" : options\.role/);
});

test("server applies proactive cooldown from Groq TPM headers", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../server.js", import.meta.url), "utf8");
  assert.match(source, /getGroqRetryDelayMs, getGroqTokenCooldownMs/);
  assert.match(source, /await waitForGroqCooldown\(\);[\s\S]*?const response = await fetch/);
  assert.match(source, /getGroqTokenCooldownMs\(response\.headers\)/);
});


test("merges cumulative system directives so later mode and safety instructions survive budgeting", () => {
  const result = limitGroqMessages([
    { role: "system", content: "BASE_ROLE_INSTRUCTIONS" },
    { role: "user", content: "previous context" },
    { role: "system", content: "LATEST_MODE_DIRECTIVE" },
    { role: "system", content: "FINAL_SAFETY_DIRECTIVE" },
    { role: "user", content: "question" }
  ], 500);
  const systemMessages = result.filter((item) => item.role === "system");
  assert.equal(systemMessages.length, 1);
  assert.ok(systemMessages[0].content.includes("BASE_ROLE_INSTRUCTIONS"));
  assert.ok(systemMessages[0].content.includes("LATEST_MODE_DIRECTIVE"));
  assert.ok(systemMessages[0].content.includes("FINAL_SAFETY_DIRECTIVE"));
});

test("preserves the tail of merged system directives when their combined prompt is oversized", () => {
  const result = limitGroqMessages([
    { role: "system", content: "BASE_ROLE_INSTRUCTIONS " + "X".repeat(9000) },
    { role: "system", content: "LATEST_MODE_DIRECTIVE" },
    { role: "user", content: "question" }
  ], 1000);
  const system = result.find((item) => item.role === "system")?.content || "";
  assert.ok(system.startsWith("BASE_ROLE_INSTRUCTIONS"));
  assert.ok(system.endsWith("LATEST_MODE_DIRECTIVE"));
  assert.ok(system.includes("[…]"));
  assert.ok(result.reduce((sum, item) => sum + item.content.length, 0) <= 1000);
});
