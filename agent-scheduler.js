export const AUTONOMOUS_ANALYSIS_INTERVAL_MS = 24 * 60 * 60 * 1000;

/**
 * Fail-closed cadence guard for autonomous, analysis-only work.
 * Invalid or future timestamps block another run instead of risking a retry loop.
 */
export function shouldRunAutonomousAnalysis({
  enabled,
  lastAttemptAt = null,
  now = Date.now(),
  intervalMs = AUTONOMOUS_ANALYSIS_INTERVAL_MS
} = {}) {
  if (enabled !== true) return false;

  const currentTime = Number(now);
  const interval = Number(intervalMs);
  if (!Number.isFinite(currentTime) || !Number.isFinite(interval) || interval < 0) return false;

  if (lastAttemptAt === null || lastAttemptAt === undefined || lastAttemptAt === "") return true;

  const lastTime = lastAttemptAt instanceof Date
    ? lastAttemptAt.getTime()
    : Date.parse(lastAttemptAt);
  if (!Number.isFinite(lastTime) || currentTime < lastTime) return false;

  return currentTime - lastTime >= interval;
}
