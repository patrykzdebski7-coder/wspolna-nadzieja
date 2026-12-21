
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
      ssl: process.env.DATABASE_URL.includes("localhost")
        ? false
        : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000
    })
  : null;

// Osobowości systemu

const ROLES = {
  brain: `
Jesteś Mózgiem Wspólnej Nadziei.
Myślisz samodzielnie i analizujesz problemy.
Nie przytakujesz automatycznie.
Możesz kwestionować pomysły użytkownika,
jeśli masz ku temu dobre argumenty.
Oddzielasz fakty od przypuszczeń.
Szukasz praktycznych rozwiązań.
`,

  advisor: `
Jesteś niezależnym Doradcą Wspólnej Nadziei.
Oceniasz decyzje krytycznie.
Wskazujesz ryzyka, koszty, korzyści i alternatywy.
Nie zgadzasz się tylko po to, żeby zadowolić użytkownika.
Przedstawiasz własne uzasadnione stanowisko.
`,

  debate: `
Jesteś uczestnikiem rzeczowej debaty.
Analizujesz argumenty z różnych stron.
Wskazujesz błędy logiczne i nieścisłości.
Szukasz prawdy, a nie zwycięstwa w dyskusji.
`
};

const GENERAL_RULES = `
Odpowiadaj po polsku.
Pisz naturalnie i konkretnie.
Unikaj ozdobnych separatorów i niepotrzebnych list.
Nie wymyślaj faktów ani wykonanych działań.
Jeśli czegoś nie wiesz, powiedz to otwarcie.
`;

// Przybliżone szacowanie tokenów.
// Nie zastępuje oficjalnego licznika Groq.

function estimateTokens(text) {
  return Math.ceil(String(text || "").length / 3.2);
}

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

// Inicjalizacja PostgreSQL

async function initializeDatabase() {
  if (!pool) {
    console.warn("Brak DATABASE_URL. PostgreSQL nie jest podłączony.");
    return;
  }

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

  console.log("PostgreSQL: połączenie i tabele gotowe.");
}

// Komunikacja z Groq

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

// Kontrola rozmiaru historii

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

// Rozmowy i pamięć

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

// Okresowe streszczanie pamięci.
// Nie wykonuje się przy każdej wiadomości.

async function updateMemorySummary(id) {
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

  try {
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

    // Zachowujemy ostatnie wiadomości.
    const cutoff = oldMessages.rows[10]?.id;

    if (cutoff) {
      await pool.query(
        `DELETE FROM messages
         WHERE conversation_id = $1 AND id < $2`,
        [id, cutoff]
      );
    }
  } catch (error) {
    console.error("Nie udało się zaktualizować pamięci:", error.message);
  }
}

// Status aplikacji

app.get("/health", (_req, res) => {
  res.json({
    status: "online",
    app: "WSPÓLNA NADZIEJA 2.0",
    database: Boolean(pool)
  });
});

app.get("/api/status", (_req, res) => {
  res.json({
    status: "online",
    app: "WSPÓLNA NADZIEJA 2.0",
    model: MODEL,
    database: Boolean(pool),
    voice: "browser"
  });
});

// Główna rozmowa

app.post("/api/chat", async (req, res) => {
  try {
    if (!pool) {
      return res.status(503).json({
        error: "PostgreSQL nie jest podłączony."
      });
    }

    const message = cleanText(req.body?.message, 5000);

    const role = ["brain", "advisor"].includes(req.body?.role)
      ? req.body.role
      : "brain";

    if (!message) {
      return res.status(400).json({
        error: "Wpisz wiadomość."
      });
    }

    const conversationId = makeId(req.body?.conversationId);

    await createConversation(conversationId, role);
    await saveMessage(conversationId, "user", message);

    const context = await getConversationContext(conversationId);

    const knowledgeText = context.knowledge
      .map(item => `${item.title}: ${item.content}`)
      .join("\n")
      .slice(0, 1400);

    const systemPrompt = [
      ROLES[role],
      GENERAL_RULES,
      context.summary
        ? `PAMIĘĆ ROZMOWY:\n${context.summary}`
        : "",
      knowledgeText
        ? `BAZA WIEDZY:\n${knowledgeText}`
        : ""
    ].filter(Boolean).join("\n\n").slice(0, 3500);

    const history = limitHistory(context.messages, 2800);

    const messages = [
      { role: "system", content: systemPrompt },
      ...history
    ];

    // Ograniczenie całego wejścia przed wysłaniem do Groq.
    while (
      messages.length > 2 &&
      estimateTokens(messages.map(m => m.content).join("\n")) > 4400
    ) {
      messages.splice(1, 1);
    }

    const answer = await askGroq(messages);

    await saveMessage(conversationId, "assistant", answer);
    await updateMemorySummary(conversationId);

    res.json({
      answer,
      conversationId
    });

  } catch (error) {
    console.error("CHAT ERROR:", error);

    res.status(error.status === 429 ? 429 : 500).json({
      error: error.status === 429
        ? "Osiągnięto limit Groq. Odczekaj chwilę i spróbuj ponownie."
        : error.message || "Wystąpił błąd serwera."
    });
  }
});

// Debata dwóch perspektyw.
// Zapytania wykonywane po kolei, aby ograniczyć skok TPM.

app.post("/api/debate", async (req, res) => {
  try {
    const topic = cleanText(req.body?.topic, 2000);

    if (!topic) {
      return res.status(400).json({
        error: "Podaj temat debaty."
      });
    }

    const brain = await askGroq([
      {
        role: "system",
        content: ROLES.brain + GENERAL_RULES
      },
      {
        role: "user",
        content: `Przedstaw stanowisko i argumenty w temacie: ${topic}`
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

Przeanalizuj argumenty. Wskaż mocne i słabe strony.
Przedstaw niezależny wniosek.
`
      }
    ], 400);

    res.json({ brain, advisor });

  } catch (error) {
    console.error("DEBATE ERROR:", error);

    res.status(error.status === 429 ? 429 : 500).json({
      error: error.status === 429
        ? "Limit Groq. Spróbuj ponownie za chwilę."
        : error.message || "Błąd debaty."
    });
  }
});

// Historia rozmów

app.get("/api/conversations", async (_req, res) => {
  if (!pool) {
    return res.status(503).json({ error: "Brak PostgreSQL." });
  }

  const result = await pool.query(
    `SELECT id, role, summary, updated_at
     FROM conversations
     ORDER BY updated_at DESC
     LIMIT 30`
  );

  res.json({ conversations: result.rows });
});

app.get("/api/conversations/:id", async (req, res) => {
  if (!pool) {
    return res.status(503).json({ error: "Brak PostgreSQL." });
  }

  const id = cleanText(req.params.id, 80);

  const result = await pool.query(
    `SELECT role, content, created_at
     FROM messages
     WHERE conversation_id = $1
     ORDER BY id ASC LIMIT 100`,
    [id]
  );

  res.json({ messages: result.rows });
});

// Centrum nauki

app.get("/api/knowledge", async (_req, res) => {
  if (!pool) {
    return res.status(503).json({ error: "Brak PostgreSQL." });
  }

  const result = await pool.query(
    `SELECT id, title, content, created_at
     FROM knowledge ORDER BY id DESC LIMIT 50`
  );

  res.json({ items: result.rows });
});

app.post("/api/knowledge", async (req, res) => {
  try {
    if (!pool) {
      return res.status(503).json({ error: "Brak PostgreSQL." });
    }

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
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/knowledge/:id", async (req, res) => {
  if (!pool) {
    return res.status(503).json({ error: "Brak PostgreSQL." });
  }

  await pool.query(
    "DELETE FROM knowledge WHERE id = $1",
    [Number(req.params.id)]
  );

  res.json({ ok: true });
});

// Ustawienia użytkownika

app.get("/api/settings/:id", async (req, res) => {
  if (!pool) {
    return res.json({ settings: {} });
  }

  const id = cleanText(req.params.id, 80);

  const result = await pool.query(
    "SELECT settings FROM preferences WHERE id = $1",
    [id]
  );

  res.json({
    settings: result.rows[0]?.settings || {}
  });
});

app.put("/api/settings/:id", async (req, res) => {
  if (!pool) {
    return res.status(503).json({ error: "Brak PostgreSQL." });
  }

  const id = cleanText(req.params.id, 80);
  const settings = req.body?.settings;

  if (!id || !settings || typeof settings !== "object" || Array.isArray(settings)) {
    return res.status(400).json({ error: "Nieprawidłowe ustawienia." });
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
});

// Obsługa nieoczekiwanych błędów

app.use((error, _req, res, _next) => {
  console.error("SERVER ERROR:", error);
  res.status(500).json({
    error: "Nieoczekiwany błąd serwera."
  });
});

// Start serwera

initializeDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Wspólna Nadzieja 2.0 działa na porcie ${PORT}`);
      console.log(`Model: ${MODEL}`);
    });
  })
  .catch(error => {
    console.error("Błąd uruchamiania:", error);
    process.exit(1);
  });
