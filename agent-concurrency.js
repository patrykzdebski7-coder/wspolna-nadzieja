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
  const outcomes = await Promise.allSettled(
    Array.from({ length: slots }, () => processOneTask())
  );
  const failure = outcomes.find(outcome => outcome.status === "rejected");
  if (failure) throw failure.reason;
  return {
    workers: slots,
    claimed: outcomes.filter(outcome => outcome.status === "fulfilled" && outcome.value).length
  };
}
