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
  panel.innerHTML = '<div class="ledger-heading"><span class="ledger-kicker">WSPÓLNA KRONIKA</span><strong>Świat pamięta nasze działania</strong><small>Odwiedziny są lokalne. Działania agentów i decyzje właściciela trafiają do wspólnej bazy PostgreSQL.</small></div><div class="ledger-stats"><div><strong id="worldDiscoveries">0</strong><span>Odkrycia lokalne</span></div><div><strong id="worldIdeas">0</strong><span>Pomysły lokalne</span></div><div><strong id="worldBonds">0</strong><span>Więzi lokalne</span></div><div><strong id="worldXp">0</strong><span>Iskry lokalne</span></div></div><p id="worldLastAction" class="ledger-last" aria-live="polite">Świat czeka na pierwsze odkrycie.</p><div id="worldRecent" class="ledger-recent"></div><div class="world-events-heading"><strong>Wydarzenia wspólnego świata</strong><span id="worldEventsStatus">Połącz panel właściciela, aby wczytać kronikę.</span></div><div id="worldEvents" class="world-events" aria-live="polite"></div>';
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
  async function loadSharedEvents(token) {
    const status = $("worldEventsStatus");
    const list = $("worldEvents");
    if (!token) { status.textContent = "Połącz panel właściciela, aby wczytać kronikę."; return; }
    status.textContent = "Pobieram wspólną kronikę z PostgreSQL…";
    try {
      const response = await fetch("/api/agent/world/events?limit=20", { headers: { "X-Owner-Token": token } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "HTTP " + response.status);
      list.replaceChildren();
      const labels = {
        council_completed: "Rada Agentów zakończyła analizę",
        task_proposed: "Nowe zadanie zaproponowane",
        task_approved: "Zadanie zatwierdzone przez właściciela",
        task_rejected: "Propozycja odrzucona",
        task_completed: "Agenci zakończyli zadanie",
        memory_verified: "Wniosek przyjęty do pamięci",
        memory_rejected: "Wniosek odrzucony"
      };
      for (const event of data.events || []) {
        const article = document.createElement("article");
        article.className = "world-event";
        const title = document.createElement("strong");
        title.textContent = labels[event.eventType] || "Wydarzenie świata";
        const detail = document.createElement("span");
        detail.textContent = event.title || event.summary || "";
        const meta = document.createElement("small");
        meta.textContent = (event.actor || "system") + " · " + new Date(event.createdAt).toLocaleString("pl-PL") + " · " + (event.state || "recorded");
        article.append(title, detail, meta);
        list.append(article);
      }
      status.textContent = "Wczytano " + (data.events || []).length + " zdarzeń ze wspólnej bazy.";
      if (!(data.events || []).length) list.textContent = "Kronika jest gotowa. Pierwsze zatwierdzone działanie pojawi się tutaj.";
    } catch (error) {
      status.textContent = "Kronika chwilowo niedostępna: " + error.message;
    }
  }
  window.addEventListener("wn:world-authenticated", event => loadSharedEvents(event.detail?.token || ""));
  render();
})();
