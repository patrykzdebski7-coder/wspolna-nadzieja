
import express from "express";
import pg from "pg";
import crypto from "node:crypto";

const { Pool } = pg;
const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "20kb" }));
app.use(express.static("public"));

const PORT = process.env.PORT || 3000;
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const MAX_OUTPUT_TOKENS = Math.min(
  1200,
  Math.max(200, Number(process.env.MAX_OUTPUT_TOKENS || 700))
);

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)
        ? false
        : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000
    })
  : null;

let databaseReady = false;

// ========================================
// OSOBOWOŚCI
// ========================================

const ROLES = {
  brain: `
Jesteś Mózgiem Wspólnej Nadziei.
Myślisz samodzielnie i analizujesz problemy.
Nie przytakujesz automatycznie.
Możesz kwestionować pomysły użytkownika.
Przedstawiasz własne argumenty i rozwiązania.
Oddzielasz fakty od przypuszczeń.
Szukasz prawdy i praktycznych rozwiązań.
`,

  advisor: `
Jesteś niezależnym Doradcą Wspólnej Nadziei.
Oceniasz decyzje krytycznie.
Wskazujesz ryzyka, koszty, korzyści i alternatywy.
Nie zgadzasz się automatycznie z użytkownikiem ani Mózgiem.
Przedstawiasz własne uzasadnione stanowisko.
`,

  debate: `
Jesteś uczestnikiem rzeczowej debaty.
Analizujesz argumenty.
Wskazujesz błędy logiczne.
Szukasz prawdy, a nie zwycięstwa w dyskusji.
`
};

const GENERAL_RULES = `
Odpowiadaj po polsku.
Pisz naturalnie i konkretnie.
Nie wymyślaj faktów ani wykonanych działań.
Jeśli czegoś nie wiesz, powiedz to otwarcie.
Odróżniaj wiedzę od przypuszczeń.
`;

// ========================================
// NARZĘDZIA
// ========================================

function cleanText(value, maxLength = 5000) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function makeId(value) {
  const id = cleanText(value, 80);
  return /^[a-zA-Z0-9_-]{10,80}$/.test(id)
    ? id
    : crypto.randomUUID();
}

function estimateTokens(text) {
  return Math.ceil(String(text || "").length / 3.2);
}

function limitHistory(messages, tokenBudget = 3000) {
  const result = [];
  let total = 0;

  for (const message of [...messages].reverse()) {
    const cost = estimateTokens(message.content) + 8;
    if (total + cost > tokenBudget) break;

    result.unshift({
      role: message.role,
      content: message.content
    });

    total += cost;
  }

  return result;
}

function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];

  return history
    .filter(item =>
      item &&
      ["user", "assistant"].includes(item.role) &&
      typeof item.content === "string"
    )
    .slice(-12)
    .map(item => ({
      role: item.role,
      content: cleanText(item.content, 3000)
    }))
    .filter(item => item.content);
}

// ========================================
// GROQ
// ========================================

async function askGroq(messages, maxTokens = MAX_OUTPUT_TOKENS) {
  if (!GROQ_API_KEY) {
    throw new Error("Brak GROQ_API_KEY w ustawieniach Render.");
  }

  const response = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: 0.65,
        max_tokens: maxTokens
      }),
      signal: AbortSignal.timeout(60000)
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data?.error?.message || `Błąd Groq: HTTP ${response.status}`
    );
    error.status = response.status;
    throw error;
  }

  const answer = data?.choices?.[0]?.message?.content;

  if (typeof answer !== "string" || !answer.trim()) {
    throw new Error("Model zwrócił pustą odpowiedź.");
  }

  return answer.trim();
}

// ========================================
// BAZA DANYCH
// ========================================

async function initializeDatabase() {
  if (!pool) {
    console.warn("PostgreSQL niepodłączony. Tryb bez bazy danych.");
    databaseReady = false;
    return;
  }

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        role TEXT NOT NULL DEFAULT 'brain',
        summary TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS messages (
        id BIGSERIAL PRIMARY KEY,
        conversation_id TEXT NOT NULL
          REFERENCES conversations(id) ON DELETE CASCADE,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS messages_conversation_idx
        ON messages(conversation_id, id DESC);

      CREATE TABLE IF NOT EXISTS knowledge (
        id BIGSERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS preferences (
        id TEXT PRIMARY KEY,
        settings JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    databaseReady = true;
    console.log("PostgreSQL: aktywny.");
  } catch (error) {
    databaseReady = false;
    console.error("PostgreSQL niedostępny:", error.message);
  }
}

async function createConversation(id, role) {
  await pool.query(
    `INSERT INTO conversations (id, role)
     VALUES ($1, $2)
     ON CONFLICT (id) DO NOTHING`,
    [id, role]
  );
}

async function saveMessage(id, role, content) {
  await pool.query(
    `INSERT INTO messages (conversation_id, role, content)
     VALUES ($1, $2, $3)`,
    [id, role, content]
  );

  await pool.query(
    `UPDATE conversations SET updated_at = NOW()
     WHERE id = $1`,
    [id]
  );
}

async function getConversationContext(id) {
  const conversation = await pool.query(
    `SELECT summary FROM conversations WHERE id = $1`,
    [id]
  );

  const messages = await pool.query(
    `SELECT role, content FROM messages
     WHERE conversation_id = $1
     ORDER BY id DESC LIMIT 16`,
    [id]
  );

  const knowledge = await pool.query(
    `SELECT title, content FROM knowledge
     ORDER BY id DESC LIMIT 5`
  );

  return {
    summary: conversation.rows[0]?.summary || "",
    messages: messages.rows.reverse(),
    knowledge: knowledge.rows
  };
}

async function updateMemorySummary(id) {
  if (!databaseReady) return;

  try {
    const count = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM messages WHERE conversation_id = $1`,
      [id]
    );

    if (count.rows[0].total < 24) return;

    const oldMessages = await pool.query(
      `SELECT id, role, content FROM messages
       WHERE conversation_id = $1
       ORDER BY id DESC LIMIT 24`,
      [id]
    );

    const conversationText = oldMessages.rows
      .reverse()
      .map(m => `${m.role}: ${m.content}`)
      .join("\n")
      .slice(0, 7500);

    const summary = await askGroq([
      {
        role: "system",
        content: `
Streść rozmowę po polsku.
Maksymalnie 800 znaków.
Zachowaj ważne cele, decyzje i ustalenia.
Nie zapisuj danych wrażliwych ani sekretów.
Nie dodawaj informacji, których nie było.
`
      },
      {
        role: "user",
        content: conversationText
      }
    ], 250);

    await pool.query(
      `UPDATE conversations SET summary = $2
       WHERE id = $1`,
      [id, summary]
    );

    const cutoff = oldMessages.rows[10]?.id;

    if (cutoff) {
      await pool.query(
        `DELETE FROM messages
         WHERE conversation_id = $1 AND id < $2`,
        [id, cutoff]
      );
    }
  } catch (error) {
    console.error("Błąd aktualizacji pamięci:", error.message);
  }
}

// ========================================
// STATUS
// ========================================

app.get("/health", (_req, res) => {
  res.json({
    status: "online",
    app: "WSPÓLNA NADZIEJA 2.0",
    database: databaseReady,
    ai: Boolean(GROQ_API_KEY)
  });
});

app.get("/api/status", (_req, res) => {
  res.json({
    status: "online",
    app: "WSPÓLNA NADZIEJA 2.0",
    model: MODEL,
    database: databaseReady,
    ai: Boolean(GROQ_API_KEY),
    voice: "browser"
  });
});

// ========================================
// GŁÓWNA ROZMOWA
// ========================================

app.post("/api/chat", async (req, res) => {
  try {
    const message = cleanText(req.body?.message, 5000);

    const role = ["brain", "advisor"].includes(req.body?.role)
      ? req.body.role
      : "brain";

    if (!message) {
      return res.status(400).json({ error: "Wpisz wiadomość." });
    }

    const conversationId = makeId(req.body?.conversationId);

    let context = {
      summary: "",
      messages: [],
      knowledge: []
    };

    let history = sanitizeHistory(req.body?.history);

    if (databaseReady) {
      try {
        await createConversation(conversationId, role);
        context = await getConversationContext(conversationId);

        if (context.messages.length === 0) {
          context.messages = history;
        }
      } catch (error) {
        console.error("Błąd odczytu bazy:", error.message);
        databaseReady = false;
      }
    }

    const knowledgeText = context.knowledge
      .map(item => `${item.title}: ${item.content}`)
      .join("\n")
      .slice(0, 1400);

    const systemPrompt = [
      ROLES[role],
      GENERAL_RULES,
      context.summary ? `PAMIĘĆ ROZMOWY:\n${context.summary}` : "",
      knowledgeText ? `BAZA WIEDZY:\n${knowledgeText}` : ""
    ].filter(Boolean).join("\n\n").slice(0, 3500);

    const selectedHistory = limitHistory(context.messages, 2800);

    const messages = [
      { role: "system", content: systemPrompt },
      ...selectedHistory,
      { role: "user", content: message }
    ];

    while (
      messages.length > 2 &&
      estimateTokens(messages.map(m => m.content).join("\n")) > 4400
    ) {
      messages.splice(1, 1);
    }

    const answer = await askGroq(messages);

    if (databaseReady) {
      try {
        await saveMessage(conversationId, "user", message);
        await saveMessage(conversationId, "assistant", answer);
        await updateMemorySummary(conversationId);
      } catch (error) {
        console.error("Błąd zapisywania:", error.message);
        databaseReady = false;
      }
    }

    res.json({
      answer,
      conversationId,
      database: databaseReady
    });

  } catch (error) {
    console.error("CHAT ERROR:", error);

    res.status(error.status === 429 ? 429 : 500).json({
      error: error.status === 429
        ? "Osiągnięto limit Groq. Spróbuj ponownie za chwilę."
        : error.message || "Wystąpił błąd serwera."
    });
  }
});

// ========================================
// DEBATA
// ========================================

app.post("/api/debate", async (req, res) => {
  try {
    const topic = cleanText(req.body?.topic, 2000);

    if (!topic) {
      return res.status(400).json({ error: "Podaj temat debaty." });
    }

    const brain = await askGroq([
      {
        role: "system",
        content: ROLES.brain + GENERAL_RULES
      },
      {
        role: "user",
        content: `Przedstaw własne stanowisko i argumenty w temacie: ${topic}`
      }
    ], 400);

    const advisor = await askGroq([
      {
        role: "system",
        content: ROLES.advisor + GENERAL_RULES
      },
      {
        role: "user",
        content: `
Temat debaty: ${topic}

Stanowisko Mózgu:
${brain}

Przeprowadź niezależną analizę.
Wskaż mocne i słabe strony stanowiska Mózgu.
Przedstaw własny wniosek.
`
      }
    ], 400);

    res.json({
      brain,
      advisor,
      note: "Debata zakończona. Oba stanowiska zostały przedstawione."
    });

  } catch (error) {
    console.error("DEBATE ERROR:", error);

    res.status(error.status === 429 ? 429 : 500).json({
      error: error.status === 429
        ? "Limit Groq. Spróbuj ponownie za chwilę."
        : error.message || "Błąd debaty."
    });
  }
});

// ========================================
// HISTORIA ROZMÓW
// ========================================

app.get("/api/conversations", async (_req, res) => {
  if (!databaseReady) {
    return res.status(503).json({
      error: "Trwała historia wymaga PostgreSQL."
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, role, summary, updated_at
       FROM conversations
       ORDER BY updated_at DESC
       LIMIT 30`
    );

    res.json({ conversations: result.rows });
  } catch (error) {
    res.status(500).json({
      error: "Nie udało się pobrać historii."
    });
  }
});

app.get("/api/conversations/:id", async (req, res) => {
  if (!databaseReady) {
    return res.status(503).json({
      error: "Historia wymaga PostgreSQL."
    });
  }

  try {
    const id = cleanText(req.params.id, 80);

    const result = await pool.query(
      `SELECT role, content, created_at
       FROM messages
       WHERE conversation_id = $1
       ORDER BY id ASC LIMIT 100`,
      [id]
    );

    res.json({ messages: result.rows });
  } catch (error) {
    res.status(500).json({
      error: "Nie udało się pobrać rozmowy."
    });
  }
});

// ========================================
// CENTRUM WIEDZY
// ========================================

app.get("/api/knowledge", async (_req, res) => {
  if (!databaseReady) {
    return res.status(503).json({
      error: "Centrum wiedzy wymaga PostgreSQL."
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, title, content, created_at
       FROM knowledge ORDER BY id DESC LIMIT 50`
    );

    res.json({ items: result.rows });
  } catch (error) {
    res.status(500).json({
      error: "Nie udało się pobrać wiedzy."
    });
  }
});

app.post("/api/knowledge", async (req, res) => {
  if (!databaseReady) {
    return res.status(503).json({
      error: "Centrum wiedzy wymaga PostgreSQL."
    });
  }

  try {
    const title = cleanText(req.body?.title, 140);
    const content = cleanText(req.body?.content, 4000);

    if (!title || !content) {
      return res.status(400).json({
        error: "Uzupełnij tytuł i treść notatki."
      });
    }

    const result = await pool.query(
      `INSERT INTO knowledge (title, content)
       VALUES ($1, $2)
       RETURNING id, title, content, created_at`,
      [title, content]
    );

    res.json({ item: result.rows[0] });
  } catch (error) {
    res.status(500).json({
      error: "Nie udało się zapisać wiedzy."
    });
  }
});

app.delete("/api/knowledge/:id", async (req, res) => {
  if (!databaseReady) {
    return res.status(503).json({
      error: "Centrum wiedzy wymaga PostgreSQL."
    });
  }

  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Nieprawidłowe ID." });
    }

    await pool.query(
      "DELETE FROM knowledge WHERE id = $1",
      [id]
    );

    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({
      error: "Nie udało się usunąć notatki."
    });
  }
});

// ========================================
// USTAWIENIA
// ========================================

app.get("/api/settings/:id", async (req, res) => {
  if (!databaseReady) {
    return res.json({ settings: {} });
  }

  try {
    const id = cleanText(req.params.id, 80);

    const result = await pool.query(
      "SELECT settings FROM preferences WHERE id = $1",
      [id]
    );

    res.json({
      settings: result.rows[0]?.settings || {}
    });
  } catch (error) {
    res.status(500).json({
      error: "Nie udało się pobrać ustawień."
    });
  }
});

app.put("/api/settings/:id", async (req, res) => {
  if (!databaseReady) {
    return res.status(503).json({
      error: "Ustawienia wymagają PostgreSQL."
    });
  }

  try {
    const id = cleanText(req.params.id, 80);
    const settings = req.body?.settings;

    if (
      !id ||
      !settings ||
      typeof settings !== "object" ||
      Array.isArray(settings)
    ) {
      return res.status(400).json({
        error: "Nieprawidłowe ustawienia."
      });
    }

    await pool.query(
      `INSERT INTO preferences (id, settings)
       VALUES ($1, $2)
       ON CONFLICT (id)
       DO UPDATE SET
         settings = EXCLUDED.settings,
         updated_at = NOW()`,
      [id, JSON.stringify(settings)]
    );

    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({
      error: "Nie udało się zapisać ustawień."
    });
  }
});

// ========================================
// OBSŁUGA BŁĘDÓW
// ========================================

app.use((error, _req, res, _next) => {
  console.error("SERVER ERROR:", error);

  res.status(500).json({
    error: "Nieoczekiwany błąd serwera."
  });
});

// ========================================
// URUCHOMIENIE
// ========================================

async function startServer() {
  await initializeDatabase();

  app.listen(PORT, () => {
    console.log(`WSPÓLNA NADZIEJA działa na porcie ${PORT}`);
    console.log(`Model AI: ${MODEL}`);
    console.log(`Groq: ${GROQ_API_KEY ? "skonfigurowany" : "BRAK KLUCZA"}`);
    console.log(`PostgreSQL: ${databaseReady ? "aktywny" : "nieaktywny"}`);
  });
}

startServer().catch(error => {
  console.error("Błąd uruchamiania serwera:", error);
  process.exit(1);
});
