import test from "node:test";
import assert from "node:assert/strict";
import { extractNeuralFeatures, recordNeuralFeedback, trainNeuralQuality } from "../neural-network.js";

test("neural feedback is rejected when PostgreSQL does not confirm the update", async () => {
  const initialState = {
    version: 2,
    samples: 0,
    inputHidden: Array.from({ length: 8 }, () => Array(6).fill(0)),
    hiddenBias: Array(6).fill(0),
    hiddenOutput: Array(6).fill(0),
    outputBias: 0
  };
  const statements = [];
  const pool = {
    async query(sql) {
      statements.push(sql.trim().split(/\s+/).slice(0, 3).join(" "));
      if (sql.includes("SELECT state FROM neural_model_state")) {
        return { rowCount: 1, rows: [{ state: initialState }] };
      }
      if (sql.includes("UPDATE neural_model_state")) {
        return { rowCount: 0, rows: [] };
      }
      return { rowCount: 1, rows: [] };
    }
  };

  await assert.rejects(
    recordNeuralFeedback(pool, Array(8).fill(0.5), 5),
    /Nie potwierdzono trwałego zapisu/
  );
  assert.ok(statements.some(statement => statement.startsWith("UPDATE neural_model_state")));
});

test("neural training features include the actual generated answer", () => {
  const short = extractNeuralFeatures({ message: "Wyjaśnij API", answer: "OK" });
  const detailed = extractNeuralFeatures({
    message: "Wyjaśnij API",
    answer: "API to interfejs programistyczny. Pozwala systemom wymieniać dane."
  });
  assert.equal(short.length, 8);
  assert.equal(detailed.length, 8);
  assert.ok(detailed[5] > short[5], "Dłuższa odpowiedź powinna zmienić cechę odpowiedzi");

  const initial = {
    version: 2,
    samples: 0,
    inputHidden: Array.from({ length: 8 }, () => Array(6).fill(0)),
    hiddenBias: Array(6).fill(0),
    hiddenOutput: Array(6).fill(0),
    outputBias: 0
  };
  const trained = trainNeuralQuality(initial, detailed, 5);
  assert.equal(trained.samples, 1);
  assert.equal(trained.version, 2);
});
