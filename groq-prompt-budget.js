/**
 * Keeps Groq input safely below the provider's per-minute token budget.
 * Character budgeting is intentionally conservative and does not depend on
 * a tokenizer package being installed in production.
 */
export function limitGroqMessages(messages, maxInputChars = 15000) {
  const input = Array.isArray(messages) ? messages : [];
  const budget = Math.max(1000, Math.floor(Number(maxInputChars) || 15000));
  if (!input.length) return [];

  const normalized = input
    .filter((item) => item && ["system", "user", "assistant"].includes(item.role))
    .map((item) => ({ role: item.role, content: String(item.content ?? "") }));

  if (!normalized.length) return [];

  const lastUserIndex = normalized.map((m) => m.role).lastIndexOf("user");
  const mandatoryIndexes = new Set(
    normalized.map((m, i) => m.role === "system" || i === lastUserIndex ? i : -1).filter((i) => i >= 0)
  );
  const result = new Array(normalized.length);
  let remaining = budget;

  // Preserve system instructions and the current user request first.
  for (const index of mandatoryIndexes) {
    const item = normalized[index];
    const content = item.content;
    if (content.length <= remaining) {
      result[index] = item;
      remaining -= content.length;
    } else {
      // System instructions are kept ahead of optional context; if necessary,
      // retain their beginning. The current request retains its ending.
      const clipped = item.role === "user" ? content.slice(-remaining) : content.slice(0, remaining);
      if (clipped.trim()) result[index] = { role: item.role, content: clipped };
      remaining -= clipped.length;
    }
  }

  // Fill the remaining budget with the newest conversation/context first.
  for (let index = normalized.length - 1; index >= 0 && remaining > 0; index -= 1) {
    if (mandatoryIndexes.has(index)) continue;
    const item = normalized[index];
    if (!item.content.trim()) continue;
    const clipped = item.content.length <= remaining ? item.content : item.content.slice(-remaining);
    if (clipped.trim()) {
      result[index] = { role: item.role, content: clipped };
      remaining -= clipped.length;
    }
  }

  return result.filter(Boolean);
}
