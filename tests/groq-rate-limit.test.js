import test from "node:test";
import assert from "node:assert/strict";
import { getGroqRetryDelayMs } from "../groq-rate-limit.js";

test("uses the longest Groq retry and token-reset signal", () => {
  const headers = new Headers({
    "retry-after": "4",
    "x-ratelimit-reset-tokens": "7.5s"
  });
  assert.equal(getGroqRetryDelayMs(headers, "try again in 3s"), 7500);
});

test("parses minute and second reset durations", () => {
  assert.equal(
    getGroqRetryDelayMs({ "x-ratelimit-reset-tokens": "1m2.5s" }, "", 1000),
    30000
  );
});

test("uses a safe fallback and caps unusually long waits", () => {
  assert.equal(getGroqRetryDelayMs({}, ""), 5000);
  assert.equal(getGroqRetryDelayMs({ "retry-after": "90" }, ""), 30000);
});

test("accepts a plain header object with case-insensitive names", () => {
  assert.equal(
    getGroqRetryDelayMs({ "X-RateLimit-Reset-Tokens": "8s" }, "", 1000),
    8000
  );
});
