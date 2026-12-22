const ALLOWED_REPAIR_PATHS = new Set([
  "server.js", "agent.js", "agent-council.js", "project-memory.js",
  "public/index.html", "public/app.js", "public/agent-ui.js",
  "public/avatar-voice.js", "public/overhaul.css",
  "tests/server.test.js", "tests/agent-council.test.js", "tests/project-memory.test.js"
]);

export function validateRepairOperations(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: "Propozycja musi być obiektem JSON." };
  }
  const title = typeof value.title === "string" ? value.title.trim().slice(0, 100) : "";
  const summary = typeof value.summary === "string" ? value.summary.trim().slice(0, 1600) : "";
  const patches = Array.isArray(value.patches) ? value.patches : [];
  const tests = Array.isArray(value.tests) ? value.tests.filter(x => typeof x === "string").slice(0, 8).map(x => x.slice(0, 240)) : [];
  if (!title || !summary || !patches.length || patches.length > 6) {
    return { ok: false, error: "Propozycja wymaga tytułu, opisu i od 1 do 6 poprawek." };
  }
  let total = 0;
  const normalized = [];
  for (const patch of patches) {
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) return { ok: false, error: "Nieprawidłowa operacja poprawki." };
    const path = String(patch.path || "");
    const oldText = typeof patch.oldText === "string" ? patch.oldText : "";
    const newText = typeof patch.newText === "string" ? patch.newText : "";
    if (!ALLOWED_REPAIR_PATHS.has(path)) return { ok: false, error: "Agent próbował zmienić niedozwolony plik: " + path };
    if (!oldText || oldText.length > 6000 || !newText || newText.length > 8000 || oldText === newText) {
      return { ok: false, error: "Poprawka ma pusty tekst albo przekracza dozwolony rozmiar." };
    }
    total += oldText.length + newText.length;
    normalized.push({ path, oldText, newText });
  }
  if (total > 24000) return { ok: false, error: "Łączny rozmiar poprawek przekracza limit 24 000 znaków." };
  if (new Set(normalized.map(x => x.path + "\\0" + x.oldText)).size !== normalized.length) {
    return { ok: false, error: "Propozycja zawiera zduplikowane operacje." };
  }
  return { ok: true, value: { title, summary, patches: normalized, tests } };
}

export function applyRepairOperations(source, operations) {
  let result = String(source);
  for (const operation of operations) {
    const first = result.indexOf(operation.oldText);
    if (first < 0 || result.indexOf(operation.oldText, first + operation.oldText.length) >= 0) {
      throw new Error("Fragment źródłowy musi występować dokładnie raz: " + operation.path);
    }
    result = result.slice(0, first) + operation.newText + result.slice(first + operation.oldText.length);
  }
  return result;
}

export function selectRepairPaths(problem, requested = []) {
  const text = String(problem || "").toLowerCase();
  const defaults = /agent|m[oó]zg|doradc|sam napraw|github|repozytor|kod|b[lł][aę]d|test|backend|api/.test(text)
    ? ["server.js", "agent.js", "agent-council.js", "tests/server.test.js"]
    : ["server.js", "public/app.js", "public/index.html", "public/overhaul.css"];
  const selected = (Array.isArray(requested) && requested.length ? requested : defaults)
    .filter(path => ALLOWED_REPAIR_PATHS.has(path));
  return [...new Set(selected)].slice(0, 5);
}
