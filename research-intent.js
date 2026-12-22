const MAX_RESEARCH_TOPIC_LENGTH = 240;
const LETTER_OR_NUMBER = "[\\p{L}\\p{N}_]";
const startsWord = new RegExp("(?<!"+LETTER_OR_NUMBER+")", "u");
const endsWord = new RegExp("(?!"+LETTER_OR_NUMBER+")", "u");

function hasWord(value, expression) {
  return new RegExp("(?<!"+LETTER_OR_NUMBER+")(?:"
    + expression + ")(?!"+LETTER_OR_NUMBER+")", "iu").test(value);
}

export function extractPublicResearchQuery(value) {
  if (typeof value !== "string") return null;
  const message = value.trim().replace(/\\s+/g, " ");
  if (!message || message.length > 2000) return null;

  const action = "(?:sprawd[zź]|wyszukaj|poszukaj|zbadaj|znajd[zź]|przeszukaj)";
  const target = "(?:internet|internecie|sieci|źr[oó]d[eł]|publikacj[\\p{L}]*|bada[nń][\\p{L}]*|dokumentacj[\\p{L}]*|artykuł[\\p{L}]*|literatur[\\p{L}]*)";
  if (!hasWord(message, action) || !hasWord(message, target)) return null;

  let topic = message
    .replace(/^\\s*(?:prosz[eę]|możesz|czy możesz|chciałbym|chciałabym)?\\s*/iu, "")
    .replace(new RegExp("(?<!"+LETTER_OR_NUMBER+")"+action+"(?!"+LETTER_OR_NUMBER+")", "giu"), " ")
    .replace(new RegExp("(?<!"+LETTER_OR_NUMBER+")(?:w\\s+)?"+target+"(?!"+LETTER_OR_NUMBER+")", "giu"), " ")
    .replace(/^\\s*(?:mi|prosz[eę])\\s*/iu, "")
    .replace(/^\\s*[:;,\\-–—]+|[:;,\\-–—]+\\s*$/gu, "")
    .replace(/\\s+/g, " ")
    .trim();

  if (topic.length < 3) return null;
  if (topic.length > MAX_RESEARCH_TOPIC_LENGTH) topic = topic.slice(0, MAX_RESEARCH_TOPIC_LENGTH).trim();
  return topic;
}
