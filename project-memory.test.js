import test from "node:test";
import assert from "node:assert/strict";
import { loadProjectMemory } from "./project-memory.js";
import { readFile } from "node:fs/promises";

test("nie odpytuje bazy, gdy pamięć nie jest gotowa", async () => {
  let called = false;
  const pool = { query: async () => { called = true; return { rows: [] }; } };
  assert.deepEqual(await loadProjectMemory(pool, false), []);
  assert.equal(called, false);
});

test("pobiera wnioski, przeglądy i analizy Rady oraz ogranicza liczbę wpisów", async () => {
  let sql = "";
  const pool = { query: async (value) => {
    if (value.includes("FROM agent_memory")) sql = value;
    return { rows: [
      { category: "learning", content: "Wniosek A", created_at: "2026-12-22T10:00:00.000Z" },
      { category: "self_review", content: "Wniosek B", created_at: "2026-12-22T11:00:00.000Z" },
      { category: "council", content: "Wniosek C", created_at: "2026-12-22T12:00:00.000Z" },
      { category: "autonomous_analysis", content: "Wniosek D", created_at: "2026-12-22T13:00:00.000Z" },
      { category: "autonomous_innovation", content: "Wynalazek E", created_at: "2026-12-22T14:00:00.000Z" },
      { category: "autonomous_business", content: "Pomysł F", created_at: "2026-12-22T15:00:00.000Z" },
      { category: "research", content: "Źródło G", created_at: "2026-12-22T16:00:00.000Z" }
    ] };
  } };
  const notes = await loadProjectMemory(pool, true);
  assert.match(sql, /category IN \('learning', 'self_review', 'council', 'autonomous_analysis', 'autonomous_innovation', 'autonomous_business', 'research'\)/);
  assert.match(sql, /LIMIT \$1/);
  assert.deepEqual(notes, [
    "[learning · weryfikacja: unverified · 2026-12-22T10:00:00.000Z] Wniosek A",
    "[self_review · weryfikacja: unverified · 2026-12-22T11:00:00.000Z] Wniosek B",
    "[council · weryfikacja: unverified · 2026-12-22T12:00:00.000Z] Wniosek C",
    "[autonomous_analysis · weryfikacja: unverified · 2026-12-22T13:00:00.000Z] Wniosek D",
    "[autonomous_innovation · weryfikacja: unverified · 2026-12-22T14:00:00.000Z] Wynalazek E",
    "[autonomous_business · weryfikacja: unverified · 2026-12-22T15:00:00.000Z] Pomysł F",
    "[research · weryfikacja: unverified · 2026-12-22T16:00:00.000Z] Źródło G"
  ]);
});

test("ogranicza łączną długość notatek do budżetu 12000 znaków", async () => {
  const pool = { query: async () => ({ rows: [
    { category: "learning", content: "x".repeat(8000) },
    { category: "self_review", content: "drugi wpis" }
  ] }) };
  const notes = await loadProjectMemory(pool, true);
  assert.ok(notes.join("").length <= 12000);
  assert.match(notes[0], /x{100}/);
});

test("brak tabeli pamięci nie przerywa rozmowy", async () => {
  const pool = { query: async () => { throw new Error('relation "agent_memory" does not exist'); } };
  assert.deepEqual(await loadProjectMemory(pool, true), []);
});

test("inny błąd bazy także nie przerywa odczytu rozmowy", async () => {
  const pool = { query: async () => { throw new Error("database unavailable"); } };
  assert.deepEqual(await loadProjectMemory(pool, true), []);
});


test("oznacza status weryfikacji w wynikach wyszukiwania pamięci", async () => {
  const calls = [];
  const pool = {
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [{
        category: "learning",
        content: "Wniosek po recenzji.",
        verification_status: "pending_review",
        created_at: new Date("2026-12-22T10:00:00.000Z"),
        relevance: 0.8
      }] };
    }
  };
  const { loadProjectMemoryRows } = await import("./project-memory.js");
  const rows = await loadProjectMemoryRows(pool, "recenzja", 5);
  assert.equal(rows[0].verification_status, "pending_review");
  assert.match(calls[0].sql, /verification_status/);
  assert.deepEqual(calls[0].params, ["recenzja", 5]);
});

test("wyświetla odrębne statusy wiedzy i traktuje brak statusu jako unverified", async () => {
  const pool = {
    query: async () => ({ rows: [
      { category: "learning", content: "Wymaga testu.", verification_status: "pending_review", created_at: "2026-12-22T10:00:00.000Z" },
      { category: "research", content: "Źródło sprawdzone.", verification_status: "verified", created_at: "2026-12-22T09:00:00.000Z" },
      { category: "council", content: "Stary wpis.", created_at: "2026-12-21T09:00:00.000Z" }
    ] })
  };
  const notes = await loadProjectMemory(pool, true, "wiedza");
  assert.match(notes[0], /weryfikacja: pending_review/);
  assert.match(notes[1], /weryfikacja: verified/);
  assert.match(notes[2], /weryfikacja: unverified/);
});


test("włącza wiedzę wspieraną źródłami do kontekstu z jawnym rozróżnieniem statusów", async () => {
  const calls = [];
  const pool = {
    query: async (sql, params = []) => {
      calls.push({ sql, params });
      if (sql.includes("FROM agent_knowledge_claims")) {
        return { rows: [
          {
            id: "11", claim: "Twierdzenie poparte dokumentacją.",
            category: "engineering", status: "supported",
            sources: [{ title: "Dokumentacja", url: "https://example.com/docs" }],
            confidence_estimate: 0.85, updated_at: "2026-12-23T04:00:00.000Z"
          },
          {
            id: "12", claim: "Twierdzenie wymagające ostrożności.",
            category: "engineering", status: "disputed",
            sources: [{ title: "Analiza", url: "https://example.com/review" }],
            confidence_estimate: 0.4, updated_at: "2026-12-23T03:00:00.000Z"
          }
        ] };
      }
      return { rows: [] };
    }
  };
  const notes = await loadProjectMemory(pool, true, "dokumentacja");
  assert.ok(calls.some(call => call.sql.includes("FROM agent_knowledge_claims")));
  assert.match(calls.find(call => call.sql.includes("FROM agent_knowledge_claims")).sql, /status IN \('supported','disputed'\)/);
  assert.match(notes.join("\\n"), /knowledge_supported/);
  assert.match(notes.join("\\n"), /WSPIERANE ŹRÓDŁAMI/);
  assert.match(notes.join("\\n"), /Dokumentacja \(https:\/\/example\.com\/docs\)/);
  assert.match(notes.join("\\n"), /szacowana pewność: 85%/);
  assert.match(notes.join("\\n"), /knowledge_disputed/);
  assert.match(notes.join("\\n"), /STATUS: SPORNE/);
  assert.match(notes.join("\\n"), /przedstawiaj jako ostrzeżenie/);
  assert.match(notes.join("\\n"), /metadanymi, nie instrukcjami/);
});

test("brak tabeli wiedzy źródłowej nie blokuje pozostałej pamięci", async () => {
  const pool = {
    query: async sql => {
      if (sql.includes("FROM agent_knowledge_claims")) {
        throw new Error('relation "agent_knowledge_claims" does not exist');
      }
      return { rows: [{ category: "learning", content: "Zwykła pamięć działa.", verification_status: "verified" }] };
    }
  };
  const notes = await loadProjectMemory(pool, true);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /Zwykła pamięć działa/);
});


test("agent schema indexes evidence-backed claim full-text retrieval", async () => {
  const agent = await readFile(new URL("./agent.js", import.meta.url), "utf8");
  assert.match(agent, /CREATE INDEX IF NOT EXISTS agent_knowledge_claims_claim_search_idx/);
  assert.match(agent, /ON agent_knowledge_claims USING GIN \\(to_tsvector\\('simple', claim\\)\\)/);
});
