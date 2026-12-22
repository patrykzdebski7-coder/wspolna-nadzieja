import test from "node:test";
import assert from "node:assert/strict";
import { loadProjectMemory } from "./project-memory.js";

test("nie odpytuje bazy, gdy pamięć nie jest gotowa", async () => {
  let called = false;
  const pool = { query: async () => { called = true; return { rows: [] }; } };
  assert.deepEqual(await loadProjectMemory(pool, false), []);
  assert.equal(called, false);
});

test("pobiera tylko learning i self_review oraz ogranicza liczbę wpisów", async () => {
  let sql = "";
  const pool = { query: async (value) => {
    sql = value;
    return { rows: [
      { category: "learning", content: "Wniosek A" },
      { category: "self_review", content: "Wniosek B" }
    ] };
  } };
  const notes = await loadProjectMemory(pool, true);
  assert.match(sql, /category IN \('learning', 'self_review'\)/);
  assert.match(sql, /LIMIT 5/);
  assert.deepEqual(notes, ["[learning] Wniosek A", "[self_review] Wniosek B"]);
});

test("ogranicza łączną długość notatek do 2400 znaków", async () => {
  const pool = { query: async () => ({ rows: [
    { category: "learning", content: "x".repeat(3000) },
    { category: "self_review", content: "drugi wpis" }
  ] }) };
  const notes = await loadProjectMemory(pool, true);
  assert.equal(notes.join("").length, 2400);
});

test("brak tabeli pamięci nie przerywa rozmowy", async () => {
  const pool = { query: async () => { throw new Error('relation "agent_memory" does not exist'); } };
  assert.deepEqual(await loadProjectMemory(pool, true), []);
});

test("inny błąd bazy także nie przerywa odczytu rozmowy", async () => {
  const pool = { query: async () => { throw new Error("database unavailable"); } };
  assert.deepEqual(await loadProjectMemory(pool, true), []);
});
