import test from "node:test";
import assert from "node:assert/strict";
import { getGroqRetryDelayMs, getGroqTokenCooldownMs, isGroqDailyRequestLimit } from "../groq-rate-limit.js";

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

test("starts a proactive cooldown when Groq reports low remaining TPM", () => {
  const headers = new Headers({
    "x-ratelimit-remaining-tokens": "1800",
    "x-ratelimit-reset-tokens": "9.5s"
  });
  assert.equal(getGroqTokenCooldownMs(headers), 9500);
});

test("does not pause when token headroom is healthy or reset is missing", () => {
  assert.equal(getGroqTokenCooldownMs({ "x-ratelimit-remaining-tokens": "7000", "x-ratelimit-reset-tokens": "8s" }), 0);
  assert.equal(getGroqTokenCooldownMs({ "x-ratelimit-remaining-tokens": "1000" }), 0);
  assert.equal(getGroqTokenCooldownMs({ "x-ratelimit-reset-tokens": "8s" }), 0);
});


test("honors Groq daily RPD retry hints instead of capping them at 30 seconds", () => {
  const message = "Rate limit reached for requests per day (RPD). Please try again in 14m24s.";
  assert.equal(isGroqDailyRequestLimit(message), true);
  assert.equal(getGroqRetryDelayMs({}, message), 14 * 60 * 1000 + 24 * 1000);
  assert.equal(isGroqDailyRequestLimit("Rate limit reached for tokens per minute (TPM)."), false);
});
