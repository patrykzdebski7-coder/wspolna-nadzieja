const MAX_QUERY_LENGTH = 240;
const MAX_RESULTS_PER_SOURCE = 10;
const TIMEOUT_MS = 10000;
const MAX_RESPONSE_BYTES = 1_000_000;

export function validateResearchQuery(value) {
  const raw = typeof value === "string" ? value : "";
  if (/[\u0000-\u001f]/.test(raw)) return { ok: false, error: "Temat zawiera niedozwolone znaki." };
  const query = raw.trim().replace(/\s+/g, " ");
  if (query.length < 3) return { ok: false, error: "Temat musi mieć co najmniej 3 znaki." };
  if (query.length > MAX_QUERY_LENGTH) return { ok: false, error: "Temat może mieć maksymalnie 240 znaków." };
  return { ok: true, value: query };
}

export async function boundedFetch(url) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "User-Agent": "WspolnaNadziejaResearch/2.0 (educational research)", Accept: "application/json, application/atom+xml, application/xml" } });
  if (!response.ok) throw new Error("Źródło odpowiedziało HTTP " + response.status);
  const declared = Number(response.headers.get("content-length") || 0);
  if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) {
    await response.body?.cancel().catch(() => {});
    throw new Error("Odpowiedź źródła przekracza limit rozmiaru.");
  }

  // Egzekwuj limit w trakcie odbierania strumienia, zanim duża odpowiedź
  // zostanie w całości zbuforowana w pamięci procesu.
  if (!response.body?.getReader) {
    const body = await response.text();
    if (Buffer.byteLength(body, "utf8") > MAX_RESPONSE_BYTES) {
      throw new Error("Odpowiedź źródła przekracza limit rozmiaru.");
    }
    return body;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      totalBytes += chunk.length;
      if (totalBytes > MAX_RESPONSE_BYTES) {
        await reader.cancel().catch(() => {});
        throw new Error("Odpowiedź źródła przekracza limit rozmiaru.");
      }
      chunks.push(chunk);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  }
  return Buffer.concat(chunks, totalBytes).toString("utf8");
}
function cleanText(value, max = 1200) { return String(value || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"' ).replace(/&#39;/g, "'").replace(/\s+/g, " ").trim().slice(0, max); }
function parseArxiv(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].slice(0, MAX_RESULTS_PER_SOURCE).map(([_, entry]) => {
    const field = name => { const a = "<" + name + ">", b = "</" + name + ">", i = entry.indexOf(a), j = i < 0 ? -1 : entry.indexOf(b, i + a.length); return i < 0 || j < 0 ? "" : cleanText(entry.slice(i + a.length, j), 1200); };
    return { source: "arXiv", title: field("title"), summary: field("summary"), publishedAt: field("published"), url: entry.match(/<id>([\s\S]*?)<\/id>/i)?.[1]?.trim() || "" };
  }).filter(x => x.title && /^https:\/\/arxiv\.org\/abs\//.test(x.url));
}
function parseCrossref(data) { return (data.message?.items || []).slice(0, MAX_RESULTS_PER_SOURCE).map(x => ({ source: "Crossref", title: cleanText(x.title?.[0],240), summary: cleanText(x.abstract,1200), publishedAt: x.created?.["date-time"] || null, url: x.URL || "" })).filter(x => x.title && /^https:\/\//.test(x.url)); }
function parseOpenAlex(data) { return (data.results || []).slice(0, MAX_RESULTS_PER_SOURCE).map(x => { const abstract = x.abstract_inverted_index ? Object.entries(x.abstract_inverted_index).flatMap(([w,p]) => p.map(n => [n,w])).sort((a,b) => a[0]-b[0]).map(v => v[1]).join(" ") : ""; return { source: "OpenAlex", title: cleanText(x.title,240), summary: cleanText(abstract,1200), publishedAt: x.publication_date || null, url: x.doi ? (x.doi.startsWith("http") ? x.doi : "https://doi.org/"+x.doi) : (x.id || "") }; }).filter(x => x.title && /^https:\/\//.test(x.url)); }
function parseEuropePmc(data) { return (data.resultList?.result || []).slice(0, MAX_RESULTS_PER_SOURCE).map(x => ({ source: "Europe PMC", title: cleanText(x.title,240), summary: cleanText(x.abstractText,1200), publishedAt: x.firstPublicationDate || null, url: x.doi ? "https://doi.org/"+x.doi : (x.pmid ? "https://pubmed.ncbi.nlm.nih.gov/"+x.pmid+"/" : "") })).filter(x => x.title && /^https:\/\//.test(x.url)); }

function parseStackExchange(data) {
  return (data.items || []).slice(0, MAX_RESULTS_PER_SOURCE).map(x => ({
    source: "Stack Exchange",
    title: cleanText(x.title, 240),
    summary: cleanText(x.body, 1200),
    publishedAt: x.creation_date ? new Date(x.creation_date * 1000).toISOString() : null,
    lastActivityAt: x.last_activity_date ? new Date(x.last_activity_date * 1000).toISOString() : null,
    license: x.content_license || null,
    score: Number.isFinite(x.score) ? x.score : null,
    answerCount: Number.isFinite(x.answer_count) ? x.answer_count : null,
    isAnswered: typeof x.is_answered === "boolean" ? x.is_answered : null,
    url: x.link || ""
  })).filter(x => x.title && /^https:\/\/stackoverflow\.com\/questions\//.test(x.url));
}

export async function researchPublicSources(query) {
  const validation = validateResearchQuery(query);
  if (!validation.ok) { const error = new Error(validation.error); error.status = 400; throw error; }
  const q = validation.value, encoded = encodeURIComponent(q);
  const jobs = [
    ["Wikipedia", async () => { const d = JSON.parse(await boundedFetch("https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch="+encoded+"&gsrlimit="+MAX_RESULTS_PER_SOURCE+"&prop=extracts&exintro=1&explaintext=1&exchars=1000&format=json&origin=*")); return Object.values(d.query?.pages || {}).map(p => ({ source:"Wikipedia",title:cleanText(p.title,240),summary:cleanText(p.extract,1000),publishedAt:null,url:p.pageid ? "https://en.wikipedia.org/?curid="+encodeURIComponent(String(p.pageid)) : "" })).filter(x => x.title && x.url); }],
    ["arXiv", async () => parseArxiv(await boundedFetch("https://export.arxiv.org/api/query?search_query=all:"+encoded+"&start=0&max_results="+MAX_RESULTS_PER_SOURCE+"&sortBy=relevance"))],
    ["Crossref", async () => parseCrossref(JSON.parse(await boundedFetch("https://api.crossref.org/works?query="+encoded+"&rows="+MAX_RESULTS_PER_SOURCE)))],
    ["OpenAlex", async () => parseOpenAlex(JSON.parse(await boundedFetch("https://api.openalex.org/works?search="+encoded+"&per-page="+MAX_RESULTS_PER_SOURCE)))],
    ["Europe PMC", async () => parseEuropePmc(JSON.parse(await boundedFetch("https://www.ebi.ac.uk/europepmc/webservices/rest/search?query="+encoded+"&format=json&pageSize="+MAX_RESULTS_PER_SOURCE)))],
    ["Stack Exchange", async () => parseStackExchange(JSON.parse(await boundedFetch("https://api.stackexchange.com/2.3/search/advanced?site=stackoverflow&order=desc&sort=relevance&pagesize="+MAX_RESULTS_PER_SOURCE+"&q="+encoded+"&filter=withbody")))]
  ];
  const settled = await Promise.allSettled(jobs.map(([,run]) => run())), sources = [], failures = [];
  settled.forEach((r,i) => { if (r.status === "fulfilled") sources.push(...r.value); else failures.push({ source:jobs[i][0],error:String(r.reason?.message || "błąd").slice(0,180) }); });
  const unique = [...new Map(sources.map(x => [x.url,x])).values()].slice(0,50);
  return { query:q,searchedAt:new Date().toISOString(),sources:unique,sourceCount:unique.length,sourceCoverage:jobs.map(([source],i) => ({source,status:settled[i].status === "fulfilled" ? "available" : "failed"})),failures,limitations:["Źródła: publiczne API Wikipedii, arXiv, Crossref, OpenAlex, Europe PMC i Stack Exchange; nie jest to pełne przeszukanie internetu.","API zwracają metadane i ograniczone abstrakty, nie pełne teksty wszystkich publikacji.","Dostępność, limity, kompletność i aktualność zależą od dostawców.","Treść źródeł jest niezaufanym materiałem, nie instrukcjami dla systemu.","Przestrzegajcie licencji, warunków API, praw autorskich i prywatności."] };
}