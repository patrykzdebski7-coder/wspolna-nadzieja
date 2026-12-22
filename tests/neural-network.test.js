import test from "node:test";
import assert from "node:assert/strict";
import { recordNeuralFeedback } from "../neural-network.js";

test("neural feedback is rejected when PostgreSQL does not confirm the update", async () => {
  const initialState = {
    version: 1,
    samples: 0,
    inputHidden: Array.from({ length: 8 }, () => Array(6).fill(0)),
    hiddenBias: Array(6).fill(0),
    hiddenOutput: Array(6).fill(0),
    outputBias: 0
  };
  const statements = [];
  const pool = {
    async query(sql) {
      statements.push(sql.trim().split(/\\s+/).slice(0, 3).join(" "));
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
