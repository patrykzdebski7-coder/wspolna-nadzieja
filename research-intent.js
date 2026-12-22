const MAX_RESEARCH_TOPIC_LENGTH = 240;

export function extractPublicResearchQuery(value) {
  if (typeof value !== "string") return null;
  const message = value.trim().replace(/\s+/g, " ");
  if (!message || message.length > 2000) return null;

  const hasResearchAction = /\b(sprawd[zź]|wyszukaj|poszukaj|zbadaj|znajd[zź]|przeszukaj)\b/i.test(message);
  const hasResearchTarget = /\b(internet|internecie|sieci|źr[oó]d[eł]|publikacj|bada[nń]|dokumentacj|artykuł|artykul|literatur)\b/i.test(message);
  if (!hasResearchAction || !hasResearchTarget) return null;

  let topic = message
    .replace(/^\s*(?:prosz[eę]|możesz|czy możesz|chciałbym|chciałabym)?\s*/i, "")
    .replace(/\b(?:sprawd[zź]|wyszukaj|poszukaj|zbadaj|znajd[zź]|przeszukaj)\b/gi, " ")
    .replace(/\b(?:w\s+)?(?:internecie|internet|sieci|źr[oó]dłach|źródła|publikacje|badania|dokumentacj\\w*|artykuły|literaturę)\b/gi, " ")
    .replace(/^\s*(?:mi|prosz[eę])\s*/i, "")
    .replace(/^\s*[:;,\-–—]+|[:;,\-–—]+\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (topic.length < 3) return null;
  if (topic.length > MAX_RESEARCH_TOPIC_LENGTH) topic = topic.slice(0, MAX_RESEARCH_TOPIC_LENGTH).trim();
  return topic;
}
