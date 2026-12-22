export function resolveAgentConcurrency(value, fallback = 3, maximum = 4) {
  const safeFallback = Number.isInteger(fallback) ? Math.min(maximum, Math.max(1, fallback)) : 3;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return safeFallback;
  return Math.min(maximum, Math.max(1, parsed));
}

export async function runAgentTaskBatch(processOneTask, concurrency) {
  if (typeof processOneTask !== "function") {
    throw new TypeError("processOneTask musi być funkcją.");
  }
  const slots = resolveAgentConcurrency(concurrency);
  const outcomes = await Promise.all(
    Array.from({ length: slots }, () => processOneTask())
  );
  return {
    workers: slots,
    claimed: outcomes.filter(Boolean).length
  };
}
