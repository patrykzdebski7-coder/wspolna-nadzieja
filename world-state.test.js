import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./public/world-state.js", import.meta.url), "utf8");
function core() {
  const window = {};
  vm.runInNewContext(source, { window, document: undefined, localStorage: undefined, console });
  return window.WNWorldStateCore;
}

test("nowy świat zaczyna bez odkryć", () => {
  const api = core();
  assert.equal(api.initial().discoveries, 0);
  assert.equal(api.initial().xp, 0);
});

test("odwiedzenie miejsca aktualizuje postęp i dziennik", () => {
  const api = core();
  const next = api.recordVisit(api.initial(), "innovation");
  assert.equal(next.discoveries, 1);
  assert.equal(next.ideas, 1);
  assert.equal(next.xp, 10);
  assert.equal(next.lastAction, "Odwiedzono: Ogród Wynalazków");
  assert.equal(next.recent.length, 1);
});

test("powtarzane odwiedziny sumują postęp, a nieznane zakładki są ignorowane", () => {
  const api = core();
  const first = api.recordVisit(api.initial(), "agent");
  const second = api.recordVisit(first, "agent");
  assert.equal(second.visits.agent, 2);
  assert.equal(second.bonds, 2);
  assert.equal(second.discoveries, 2);
  assert.equal(api.recordVisit(second, "unknown").discoveries, 2);
});

test("odczyt pamięci odrzuca błędny format i ogranicza niebezpieczne wartości", () => {
  const api = core();
  assert.equal(api.normalize({ version: 99 }).discoveries, 0);
  const clean = api.normalize({ version: 1, discoveries: -8, xp: 4.8, recent: ["a".repeat(150)] });
  assert.equal(clean.discoveries, 0);
  assert.equal(clean.xp, 4);
  assert.equal(clean.recent[0].length, 100);
});
