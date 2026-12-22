const ALLOWED_STATUSES = new Set(["unverified", "supported", "disputed", "rejected"]);
const MAX_POSTGRES_BIGINT = 9223372036854775807n;

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function validateSources(value) {
  if (value === undefined) return { ok: true, value: [] };
  if (!Array.isArray(value) || value.length > 10) {
    return { ok: false, error: "Źródła muszą być listą maksymalnie 10 pozycji." };
  }
  const sources = [];
  for (const item of value) {
    const title = cleanText(item?.title, 300);
    const url = cleanText(item?.url, 2000);
    if (!title || !url) return { ok: false, error: "Każde źródło musi mieć tytuł i adres URL." };
    let parsed;
    try { parsed = new URL(url); } catch { return { ok: false, error: "Nieprawidłowy adres źródła." }; }
    if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) {
      return { ok: false, error: "Źródło musi używać adresu HTTP(S) bez danych logowania." };
    }
    sources.push({ title, url: parsed.toString() });
  }
  return { ok: true, value: sources };
}

export function isValidKnowledgeClaimId(value) {
  if (typeof value === "number" && !Number.isSafeInteger(value)) return false;
  const raw = String(value ?? "");
  if (!/^[1-9][0-9]{0,18}$/.test(raw)) return false;
  try { return BigInt(raw) <= MAX_POSTGRES_BIGINT; } catch { return false; }
}

export function validateKnowledgeClaimInput(input) {
  const claim = cleanText(input?.claim, 4000);
  if (!claim || claim.length < 8) return { ok: false, error: "Twierdzenie musi mieć od 8 do 4000 znaków." };
  const category = cleanText(input?.category || "general", 80) || "general";
  const sources = validateSources(input?.sources);
  if (!sources.ok) return sources;
  const confidence = input?.confidenceEstimate;
  if (confidence !== undefined && (typeof confidence !== "number" || !Number.isFinite(confidence) || confidence < 0 || confidence > 1)) {
    return { ok: false, error: "Pewność musi być liczbą od 0 do 1." };
  }
  const supersedesId = input?.supersedesId;
  if (supersedesId !== undefined && !isValidKnowledgeClaimId(supersedesId)) {
    return { ok: false, error: "ID zastępowanego twierdzenia musi być dodatnim identyfikatorem BIGINT." };
  }
  return {
    ok: true,
    value: {
      claim, category, sources: sources.value,
      confidenceEstimate: confidence ?? null,
      supersedesId: supersedesId === undefined ? null : String(supersedesId)
    }
  };
}

export function validateKnowledgeStatusChange(input, currentSources = []) {
  const status = cleanText(input?.status, 30);
  const reason = cleanText(input?.reason, 1000);
  if (!ALLOWED_STATUSES.has(status)) {
    return { ok: false, error: "Dozwolone statusy: unverified, supported, disputed, rejected. Status verified nie jest dostępny." };
  }
  if (reason.length < 5) return { ok: false, error: "Podaj uzasadnienie zmiany statusu (co najmniej 5 znaków)." };
  if (status === "supported" && (!Array.isArray(currentSources) || currentSources.length === 0)) {
    return { ok: false, error: "Status supported wymaga co najmniej jednego zapisanego źródła." };
  }
  return { ok: true, value: { status, reason } };
}

export const KNOWLEDGE_STATUSES = Object.freeze([...ALLOWED_STATUSES]);
