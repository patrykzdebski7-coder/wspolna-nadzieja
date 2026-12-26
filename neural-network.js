const INPUTS = 8;
const HIDDEN = 6;
const LEARNING_RATE = 0.08;
const MIN_TRAINING_SAMPLES = 12;

function sigmoid(value) {
  const x = Math.max(-30, Math.min(30, value));
  return 1 / (1 + Math.exp(-x));
}

function createInitialState() {
  // Małe, deterministyczne wagi: powtarzalne testy i brak losowego zachowania.
  return {
    version: 1,
    samples: 0,
    inputHidden: Array.from({ length: INPUTS }, (_, i) =>
      Array.from({ length: HIDDEN }, (_, j) => (((i + 3) * (j + 5)) % 11 - 5) * 0.006)),
    hiddenBias: Array(HIDDEN).fill(0),
    hiddenOutput: Array.from({ length: HIDDEN }, (_, i) => (i - 2.5) * 0.01),
    outputBias: 0
  };
}

function normalizeState(value) {
  if (!value || value.version !== 1 || !Array.isArray(value.inputHidden)
      || value.inputHidden.length !== INPUTS || !Array.isArray(value.hiddenBias)
      || value.hiddenBias.length !== HIDDEN || !Array.isArray(value.hiddenOutput)
      || value.hiddenOutput.length !== HIDDEN) return createInitialState();
  return {
    version: 1,
    samples: Math.max(0, Math.floor(Number(value.samples) || 0)),
    inputHidden: value.inputHidden.map(row => Array.from({ length: HIDDEN }, (_, j) => clamp(row[j], -3, 3))),
    hiddenBias: value.hiddenBias.map(x => clamp(x, -3, 3)),
    hiddenOutput: value.hiddenOutput.map(x => clamp(x, -3, 3)),
    outputBias: clamp(value.outputBias, -3, 3)
  };
}

function clamp(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : 0;
}

export function extractNeuralFeatures({ message = "", answer = "", role = "brain", context = "", historyCount = 0 } = {}) {
  const text = String(message).slice(0, 10000);
  const lower = text.toLocaleLowerCase("pl");
  const response = String(answer).slice(0, 10000);
  const responseLower = response.toLocaleLowerCase("pl");
  return [
    Math.min(1, text.length / 1200),
    /[?？]/.test(text) ? 1 : 0,
    /\b(function|const|let|class|import|api|kod|błąd|error)\b/i.test(text) ? 1 : 0,
    /\b(lista|kroki|plan|porównaj|wymień|analiza)\b/i.test(lower) ? 1 : 0,
    /\b(pilne|natychmiast|awaria|nie działa|pomocy)\b/i.test(lower) ? 1 : 0,
    Math.min(1, response.length / 1800) * (/[.!?]/.test(response) ? 1 : 0.5),
    role === "advisor" ? 1 : 0,
    Math.min(1, Math.max(0, Number(historyCount) || 0) / 12)
  ];
}

function forward(state, features) {
  const hidden = Array.from({ length: HIDDEN }, (_, j) => sigmoid(
    state.hiddenBias[j] + features.reduce((sum, feature, i) => sum + feature * state.inputHidden[i][j], 0)
  ));
  const output = sigmoid(state.outputBias + hidden.reduce((sum, value, j) => sum + value * state.hiddenOutput[j], 0));
  return { hidden, output };
}

export function predictNeuralQuality(rawState, rawFeatures) {
  const state = normalizeState(rawState);
  const features = Array.from({ length: INPUTS }, (_, i) => clamp(rawFeatures?.[i], 0, 1));
  const prediction = forward(state, features).output;
  return {
    score: Number(prediction.toFixed(4)),
    samples: state.samples,
    trained: state.samples >= MIN_TRAINING_SAMPLES,
    ready: state.samples >= MIN_TRAINING_SAMPLES
  };
}

export function trainNeuralQuality(rawState, rawFeatures, rating) {
  const state = normalizeState(rawState);
  const features = Array.from({ length: INPUTS }, (_, i) => clamp(rawFeatures?.[i], 0, 1));
  const target = clamp(rating, 1, 5) / 5;
  const { hidden, output } = forward(state, features);
  const outputDelta = (output - target) * output * (1 - output);
  const oldOutputWeights = [...state.hiddenOutput];

  for (let j = 0; j < HIDDEN; j += 1) {
    state.hiddenOutput[j] = clamp(state.hiddenOutput[j] - LEARNING_RATE * outputDelta * hidden[j], -3, 3);
    const hiddenDelta = outputDelta * oldOutputWeights[j] * hidden[j] * (1 - hidden[j]);
    state.hiddenBias[j] = clamp(state.hiddenBias[j] - LEARNING_RATE * hiddenDelta, -3, 3);
    for (let i = 0; i < INPUTS; i += 1) {
      state.inputHidden[i][j] = clamp(
        state.inputHidden[i][j] - LEARNING_RATE * hiddenDelta * features[i], -3, 3
      );
    }
  }
  state.outputBias = clamp(state.outputBias - LEARNING_RATE * outputDelta, -3, 3);
  state.samples += 1;
  return state;
}

let schemaPromise;
let memoryState = createInitialState();
let writeQueue = Promise.resolve();

async function ensureSchema(pool) {
  if (!pool) return false;
  if (!schemaPromise) {
    schemaPromise = pool.query(`
      CREATE TABLE IF NOT EXISTS neural_model_state (
        id SMALLINT PRIMARY KEY CHECK (id = 1),
        state JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `).then(() => pool.query(
      `INSERT INTO neural_model_state (id, state) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify(createInitialState())]
    )).then(() => true).catch(error => {
      schemaPromise = null;
      console.warn("Neural model storage unavailable:", error.message);
      return false;
    });
  }
  return schemaPromise;
}

async function loadState(pool) {
  if (!pool || !(await ensureSchema(pool))) return memoryState;
  try {
    const result = await pool.query("SELECT state FROM neural_model_state WHERE id=1");
    return normalizeState(result.rows[0]?.state);
  } catch (error) {
    console.warn("Neural model read error:", error.message);
    return memoryState;
  }
}

export async function getNeuralModelStatus(pool) {
  const state = await loadState(pool);
  return {
    architecture: "8-6-1 MLP",
    algorithm: "backpropagation + sigmoid + SGD",
    samples: state.samples,
    minimumSamplesForGuidance: MIN_TRAINING_SAMPLES,
    trained: state.samples >= MIN_TRAINING_SAMPLES,
    storage: pool ? "PostgreSQL (z pamięcią procesu jako awaryjny fallback)" : "pamięć procesu — nietrwała",
    note: "Model pomocniczy uczy się przewidywać ocenę odpowiedzi na podstawie cech pytania, długości odpowiedzi i jawnych ocen użytkownika. Nie uczy ani nie zmienia wag głównego modelu językowego."
  };
}

export async function getNeuralGuidance(pool, features) {
  const state = await loadState(pool);
  const result = predictNeuralQuality(state, features);
  if (!result.trained) return null;
  if (result.score < 0.42) return "Dodatkowa kontrola jakości: odpowiedz ostrożnie, sprawdź założenia i jasno wskaż niepewność.";
  if (result.score < 0.55) return "Dopasuj odpowiedź uważnie do kontekstu; w razie istotnej niejasności zadaj jedno pytanie.";
  return null;
}

export async function recordNeuralFeedback(pool, features, rating) {
  const run = writeQueue.then(async () => {
    let state;
    if (pool) {
      if (!(await ensureSchema(pool))) {
        throw new Error("Nie można przygotować trwałego zapisu sieci neuronowej.");
      }
      // Odczyt i zapis muszą się udać. Nie uczymy na awaryjnym, potencjalnie
      // nieaktualnym stanie procesu, bo mogłoby to nadpisać trwale zapisane wagi.
      const stored = await pool.query("SELECT state FROM neural_model_state WHERE id=1");
      if (!stored.rowCount) throw new Error("Brak trwałego stanu sieci neuronowej.");
      state = normalizeState(stored.rows[0].state);
    } else {
      state = memoryState;
    }

    const next = trainNeuralQuality(state, features, rating);
    if (pool) {
      const saved = await pool.query(
        "UPDATE neural_model_state SET state=$1::jsonb, updated_at=NOW() WHERE id=1",
        [JSON.stringify(next)]
      );
      if (saved.rowCount !== 1) throw new Error("Nie potwierdzono trwałego zapisu sieci neuronowej.");
    }
    // Zmieniamy stan awaryjny dopiero po potwierdzonym zapisie (lub w trybie
    // jawnie nietrwałym, gdy aplikacja nie ma skonfigurowanej bazy).
    memoryState = next;
    return {
      ...predictNeuralQuality(next, features),
      persisted: Boolean(pool),
      storage: pool ? "postgresql" : "process_memory"
    };
  });
  writeQueue = run.then(() => undefined, () => undefined);
  return run;
}
