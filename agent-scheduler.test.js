import test from "node:test";
import assert from "node:assert/strict";
import {
  AUTONOMOUS_ANALYSIS_INTERVAL_MS,
  shouldRunAutonomousAnalysis
} from "./agent-scheduler.js";

const now = Date.parse("2026-12-22T12:00:00.000Z");

test("autonomous analysis stays disabled unless explicitly enabled", () => {
  assert.equal(shouldRunAutonomousAnalysis({ enabled: false, now }), false);
  assert.equal(shouldRunAutonomousAnalysis({ enabled: undefined, now }), false);
  assert.equal(shouldRunAutonomousAnalysis({ enabled: true, now }), true);
});

test("enforces the full 24-hour interval from the last attempt", () => {
  const lastAttemptAt = new Date(now - AUTONOMOUS_ANALYSIS_INTERVAL_MS + 1);
  assert.equal(shouldRunAutonomousAnalysis({ enabled: true, lastAttemptAt, now }), false);
  assert.equal(shouldRunAutonomousAnalysis({
    enabled: true,
    lastAttemptAt: new Date(now - AUTONOMOUS_ANALYSIS_INTERVAL_MS),
    now
  }), true);
});

test("accepts database timestamp strings and permits the first attempt", () => {
  assert.equal(shouldRunAutonomousAnalysis({
    enabled: true,
    lastAttemptAt: "2026-12-21T12:00:00.000Z",
    now
  }), true);
  assert.equal(shouldRunAutonomousAnalysis({ enabled: true, now }), true);
});

test("fails closed for invalid or future timestamps and invalid clock values", () => {
  assert.equal(shouldRunAutonomousAnalysis({ enabled: true, lastAttemptAt: "not-a-date", now }), false);
  assert.equal(shouldRunAutonomousAnalysis({ enabled: true, lastAttemptAt: new Date(now + 1), now }), false);
  assert.equal(shouldRunAutonomousAnalysis({ enabled: true, now: Number.NaN }), false);
});
