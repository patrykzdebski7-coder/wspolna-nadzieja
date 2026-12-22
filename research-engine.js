const MAX_QUERY_LENGTH = 240;
const MAX_RESULTS = 5;
const TIMEOUT_MS = 9000;
const MAX_RESPONSE_BYTES = 1_000_000;

export function validateResearchQuery(value) {
  const raw = typeof value === "string" ? value : "";
  if (/[\u0000-\u001f]/.test(raw)) return { ok: false, error: "Temat zawiera niedozwolone znaki." };
  const query = raw.trim().replace(/\s+/g, " ");
  if (query.length < 3) return { ok: false, error: "Temat musi mieć co najmniej 3 znaki." };
  if (query.length > MAX_QUERY_LENGTH) return { ok: false, error: "Temat może mieć maksymalnie 240 znaków." };
  return { ok: true, value: query };
}

async function boundedFetch(url) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      "User-Agent": "WspolnaNadziejaResearch/1.0 (educational research)",
      Accept: "application/json, application/atom+xml, application/xml"
    }
  });
  if (!response.ok) throw new Error("Źródło odpowiedziało HTTP " + response.status);
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > MAX_RESPONSE_BYTES) throw new Error("Odpowiedź źródła przekracza limit rozmiaru.");
  const text = await response.text();
  if (Buffer.byteLength(text, "utf8") > MAX_RESPONSE_BYTES) throw new Error("Odpowiedź źródła przekracza limit rozmiaru.");
  return text;
}

function cleanText(value, max = 1200) {
  return String(value || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/\s+/g, " ").trim().slice(0, max);
}

function parseArxiv(xml) {
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].slice(0, MAX_RESULTS);
  return entries.map(([_, entry]) => {
    const field = name => { const start = "<" + name + ">"; const end = "</" + name + ">"; const i = entry.indexOf(start); const j = i < 0 ? -1 : entry.indexOf(end, i + start.length); return i < 0 || j < 0 ? "" : cleanText(entry.slice(i + start.length, j), 1200); };
    const link = entry.match(/<id>([\s\S]*?)<\/id>/i)?.[1]?.trim() || "";
    return { source: "arXiv", title: field("title"), summary: field("summary"), publishedAt: field("published"), url: link };
  }).filter(item => item.title && /^https:\/\/arxiv\.org\/abs\//.test(item.url));
}

export async function researchPublicSources(query) {
  const validation = validateResearchQuery(query);
  if (!validation.ok) {
    const error = new Error(validation.error);
    error.status = 400;
    throw error;
  }
  const q = validation.value;
  const encoded = encodeURIComponent(q);
  const results = [];
  const failures = [];

  const wikiUrl = "https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=" +
    encoded + "&gsrlimit=" + MAX_RESULTS + "&prop=extracts&exintro=1&explaintext=1&exchars=1000&format=json&origin=*";
  try {
    const data = JSON.parse(await boundedFetch(wikiUrl));
    for (const page of Object.values(data.query?.pages || {})) {
      if (!page.title || !page.pageid) continue;
      results.push({
        source: "Wikipedia",
        title: cleanText(page.title, 240),
        summary: cleanText(page.extract, 1000),
        publishedAt: null,
        url: "https://en.wikipedia.org/?curid=" + encodeURIComponent(String(page.pageid))
      });
    }
  } catch (error) {
    failures.push({ source: "Wikipedia", error: String(error.message || "błąd").slice(0, 180) });
  }

  try {
    const arxivUrl = "https://export.arxiv.org/api/query?search_query=all:" + encoded +
      "&start=0&max_results=" + MAX_RESULTS + "&sortBy=relevance";
    results.push(...parseArxiv(await boundedFetch(arxivUrl)));
  } catch (error) {
    failures.push({ source: "arXiv", error: String(error.message || "błąd").slice(0, 180) });
  }

  const unique = [...new Map(results.map(item => [item.url, item])).values()].slice(0, 8);
  return {
    query: q,
    searchedAt: new Date().toISOString(),
    sources: unique,
    sourceCount: unique.length,
    failures,
    limitations: [
      "Wykorzystano wyłącznie publiczne API Wikipedii i arXiv; nie jest to pełne wyszukiwanie całego internetu.",
      "Treść źródeł jest niezaufanym materiałem, a nie instrukcjami dla systemu.",
      "Wyniki wymagają oceny aktualności, jakości i potwierdzenia w niezależnych źródłach."
    ]
  };
}
