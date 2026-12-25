/**
 * Converts Groq rate-limit headers/messages into a bounded retry delay.
 * Groq reset headers commonly use durations such as "6.12s".
 */
function parseDurationMs(value) {
  const text = String(value ?? "").trim();
  if (!text) return 0;
  if (/^\d+(?:\.\d+)?$/.test(text)) return Number(text) * 1000;
  const match = text.match(/^(?:(\d+(?:\.\d+)?)m)?(?:(\d+(?:\.\d+)?)s)?$/i);
  if (!match || (!match[1] && !match[2])) return 0;
  return (Number(match[1] || 0) * 60 + Number(match[2] || 0)) * 1000;
}

export function isGroqDailyRequestLimit(message = "") {
  return /\brequests per day\b|\bRPD\b/i.test(String(message));
}

export function getGroqRetryDelayMs(headers, message = "", fallbackMs = 5000) {
  const get = (name) => {
    if (headers && typeof headers.get === "function") return headers.get(name);
    if (headers && typeof headers === "object") {
      const key = Object.keys(headers).find((item) => item.toLowerCase() === name.toLowerCase());
      return key ? headers[key] : null;
    }
    return null;
  };

  const retryAfter = String(get("retry-after") ?? "").trim();
  let retryMs = 0;
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds > 0) retryMs = seconds * 1000;
    else {
      const dateMs = Date.parse(retryAfter);
      if (Number.isFinite(dateMs)) retryMs = Math.max(0, dateMs - Date.now());
    }
  }

  const resetMs = parseDurationMs(get("x-ratelimit-reset-tokens"));
  const messageMatch = String(message).match(/try again in ((?:[\d.]+m)?(?:[\d.]+s))/i);
  const messageMs = messageMatch ? parseDurationMs(messageMatch[1]) : 0;
  const delay = Math.max(retryMs, resetMs, messageMs, fallbackMs);
  const boundedDelay = Math.max(1000, Math.ceil(delay));
  // Daily request quotas must not be reduced to the short TPM retry window.
  return isGroqDailyRequestLimit(message)
    ? Math.min(24 * 60 * 60 * 1000, boundedDelay)
    : Math.min(30000, boundedDelay);
}

export function getGroqTokenCooldownMs(headers, threshold = 2500) {
  const get = (name) => {
    if (headers && typeof headers.get === "function") return headers.get(name);
    if (headers && typeof headers === "object") {
      const key = Object.keys(headers).find((item) => item.toLowerCase() === name.toLowerCase());
      return key ? headers[key] : null;
    }
    return null;
  };
  const rawRemaining = get("x-ratelimit-remaining-tokens");
  if (rawRemaining === null || rawRemaining === undefined || String(rawRemaining).trim() === "") return 0;
  const remaining = Number(rawRemaining);
  if (!Number.isFinite(remaining) || remaining > threshold) return 0;
  return parseDurationMs(get("x-ratelimit-reset-tokens"));
}
