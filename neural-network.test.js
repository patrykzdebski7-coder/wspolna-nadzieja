import test from "node:test";
import assert from "node:assert/strict";
import { extractNeuralFeatures, predictNeuralQuality, trainNeuralQuality } from "./neural-network.js";

test("sieć neuronowa ma architekturę 8-6-1 i stabilną predykcję", () => {
  const features = extractNeuralFeatures({ message: "Jak poprawić plan?", role: "brain", historyCount: 3 });
  const a = predictNeuralQuality(undefined, features);
  const b = predictNeuralQuality(undefined, features);
  assert.equal(a.score, b.score);
  assert.equal(a.samples, 0);
  assert.equal(a.trained, false);
  assert.ok(a.score > 0 && a.score < 1);
});

test("ekstrakcja cech ogranicza zakres i rozpoznaje kontekst", () => {
  const features = extractNeuralFeatures({ message: "Pilne: napraw kod API?", role: "advisor", context: "notatka", historyCount: 99 });
  assert.equal(features.length, 8);
  assert.equal(features[1], 1);
  assert.equal(features[2], 1);
  assert.equal(features[4], 1);
  assert.equal(features[5], 0.15); // kontekst dodaje sygnał; długość odpowiedzi jest pusta w tym teście
  assert.equal(features[6], 1);
  assert.equal(features[7], 1);
});

test("jawne oceny aktualizują wagi i zwiększają licznik próbek", () => {
  const features = extractNeuralFeatures({ message: "Wyjaśnij plan krok po kroku." });
  let state;
  for (let i = 0; i < 20; i += 1) state = trainNeuralQuality(state, features, 5);
  const result = predictNeuralQuality(state, features);
  assert.equal(result.samples, 20);
  assert.equal(result.trained, true);
  assert.ok(result.score > 0.5);
});

test("niedozwolone dane wejściowe nie powodują NaN ani wyjścia poza zakres", () => {
  const state = trainNeuralQuality(undefined, [NaN, Infinity, -5], 9);
  const result = predictNeuralQuality(state, [NaN, Infinity, -1]);
  assert.ok(Number.isFinite(result.score));
  assert.ok(result.score >= 0 && result.score <= 1);
  assert.equal(result.samples, 1);
});
