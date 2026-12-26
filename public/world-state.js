(() => {
  "use strict";
  const KEY = "wn_world_state_v1";
  const LABELS = {
    brain: "Wieża Mózgu", advisor: "Gabinet Doradcy", debate: "Sala Debat",
    agent: "Warsztat Agentów", innovation: "Ogród Wynalazków",
    avatar: "Dom Awatara", collab: "Pracownia Współpracy",
    studio: "Studio Twórców", aihub: "Arsenał Narzędzi",
    business: "Pracownia Możliwości", center: "Centrum Świata"
  };
  const initial = () => ({ version: 1, visits: {}, discoveries: 0, ideas: 0, bonds: 0, xp: 0, lastAction: "Świat czeka na pierwsze odkrycie.", recent: [] });
  function normalize(value) {
    if (!value || typeof value !== "object" || value.version !== 1) return initial();
    const clean = initial();
    for (const key of ["discoveries", "ideas", "bonds", "xp"]) {
      const n = Number(value[key]);
      clean[key] = Number.isFinite(n) ? Math.max(0, Math.min(1000000, Math.floor(n))) : 0;
    }
    if (value.visits && typeof value.visits === "object" && !Array.isArray(value.visits)) {
      for (const [key, count] of Object.entries(value.visits)) {
        if (Object.hasOwn(LABELS, key)) clean.visits[key] = Math.max(0, Math.min(1000000, Math.floor(Number(count) || 0)));
      }
    }
    clean.lastAction = typeof value.lastAction === "string" ? value.lastAction.slice(0, 100) : clean.lastAction;
    clean.recent = Array.isArray(value.recent) ? value.recent.filter(x => typeof x === "string").slice(0, 3).map(x => x.slice(0, 100)) : [];
    return clean;
  }
  function recordVisit(state, tab) {
    if (!Object.hasOwn(LABELS, tab)) return normalize(state);
    const next = normalize(state);
    next.visits[tab] = (next.visits[tab] || 0) + 1;
    next.discoveries += 1;
    next.xp += 10;
    if (tab === "innovation" || tab === "studio") next.ideas += 1;
    if (tab === "agent" || tab === "collab" || tab === "avatar") next.bonds += 1;
    next.lastAction = "Odwiedzono: " + LABELS[tab];
    next.recent = [next.lastAction, ...next.recent].slice(0, 3);
    return next;
  }
  const core = { initial, normalize, recordVisit, labels: LABELS };
  if (typeof window !== "undefined") window.WNWorldStateCore = core;
  if (typeof document === "undefined") return;
  const root = document.querySelector(".world-home");
  if (!root) return;
  const panel = document.createElement("section");
  panel.className = "world-ledger";
  panel.setAttribute("aria-label", "Pamięć i postęp świata");
  panel.innerHTML = '<div class="ledger-heading"><span class="ledger-kicker">PAMIĘĆ ŚWIATA</span><strong>Każda wyprawa zostawia ślad</strong><small>Twoje odkrycia zmieniają historię tego świata na tym urządzeniu.</small></div><div class="ledger-stats"><div><strong id="worldDiscoveries">0</strong><span>Odkrycia</span></div><div><strong id="worldIdeas">0</strong><span>Pomysły</span></div><div><strong id="worldBonds">0</strong><span>Więzi</span></div><div><strong id="worldXp">0</strong><span>Iskry</span></div></div><p id="worldLastAction" class="ledger-last" aria-live="polite">Świat czeka na pierwsze odkrycie.</p><div id="worldRecent" class="ledger-recent"></div>';
  root.append(panel);
  let state;
  try { state = core.normalize(JSON.parse(localStorage.getItem(KEY) || "null")); }
  catch { state = core.initial(); }
  const $ = id => panel.querySelector("#" + id);
  function render() {
    $("worldDiscoveries").textContent = state.discoveries;
    $("worldIdeas").textContent = state.ideas;
    $("worldBonds").textContent = state.bonds;
    $("worldXp").textContent = state.xp;
    $("worldLastAction").textContent = state.lastAction;
    const recent = $("worldRecent");
    recent.replaceChildren();
    for (const item of state.recent) {
      const line = document.createElement("span");
      line.textContent = item;
      recent.append(line);
    }
  }
  document.querySelectorAll(".world-home [data-tab], .app-nav [data-tab]").forEach(button => {
    button.addEventListener("click", () => {
      const tab = button.getAttribute("data-tab");
      const next = core.recordVisit(state, tab);
      if (next.discoveries === state.discoveries) return;
      state = next;
      try { localStorage.setItem(KEY, JSON.stringify(state)); }
      catch (error) { console.warn("Pamięć świata jest niedostępna:", error); }
      render();
    });
  });
  render();
})();
