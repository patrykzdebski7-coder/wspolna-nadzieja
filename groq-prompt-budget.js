/**
 * Bounds Groq input conservatively without requiring a tokenizer at runtime.
 * The current user request always gets reserved space; oversized system
 * context cannot silently consume the entire budget.
 */
export function limitGroqMessages(messages, maxInputChars = 6000) {
  const input = Array.isArray(messages) ? messages : [];
  const budget = Math.max(1, Math.floor(Number(maxInputChars) || 6000));
  const normalizedInput = input
    .filter((item) => item && ["system", "user", "assistant"].includes(item.role))
    .map((item) => ({ role: item.role, content: String(item.content ?? "") }));

  if (!normalizedInput.length) return [];

  // System messages are cumulative instructions. Merge them before budgeting
  // so an early, long system prompt cannot silently discard later directives
  // such as the selected response mode or safety guidance.
  const systemMessages = normalizedInput.filter((item) => item.role === "system");
  const normalized = [];
  let systemMerged = false;
  for (const item of normalizedInput) {
    if (item.role !== "system") {
      normalized.push(item);
    } else if (!systemMerged) {
      normalized.push({ role: "system", content: systemMessages.map((entry) => entry.content).filter(Boolean).join("\\n\\n") });
      systemMerged = true;
    }
  }

  const lastUserIndex = normalized.map((item) => item.role).lastIndexOf("user");
  const result = new Array(normalized.length);
  let remaining = budget;

  // Reserve at least 40% for the latest request (or all available space).
  if (lastUserIndex >= 0) {
    const userReserve = Math.min(remaining, Math.max(1, Math.floor(budget * 0.4)));
    const content = normalized[lastUserIndex].content;
    const clipped = content.length > userReserve ? content.slice(-userReserve) : content;
    if (clipped.trim()) {
      result[lastUserIndex] = { role: "user", content: clipped };
      remaining -= clipped.length;
    }
  }

  // Keep the beginnings of system instructions, but cap their combined size.
  const systemReserve = Math.min(remaining, Math.floor(budget * 0.6));
  let systemRemaining = systemReserve;
  for (let index = 0; index < normalized.length && systemRemaining > 0; index += 1) {
    const item = normalized[index];
    if (item.role !== "system") continue;
    const marker = "\n[…]\n";
    let clipped;
    if (item.content.length > systemRemaining && systemRemaining > marker.length + 2) {
      const available = systemRemaining - marker.length;
      const headLength = Math.ceil(available * 0.7);
      const tailLength = available - headLength;
      clipped = item.content.slice(0, headLength) + marker + (tailLength > 0 ? item.content.slice(-tailLength) : "");
    } else {
      clipped = item.content.slice(0, systemRemaining);
    }
    if (clipped.trim()) {
      result[index] = { role: "system", content: clipped };
      systemRemaining -= clipped.length;
      remaining -= clipped.length;
    }
  }

  // Fill leftover space with the newest conversation context first.
  for (let index = normalized.length - 1; index >= 0 && remaining > 0; index -= 1) {
    if (index === lastUserIndex || normalized[index].role === "system") continue;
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
