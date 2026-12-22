import express from "express";

const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public", { extensions: ["html"] }));

const PORT = process.env.PORT || 3000;
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

async function askGroq(messages) {
  if (!GROQ_API_KEY) {
    throw new Error("Brak GROQ_API_KEY w zmiennych środowiskowych Render.");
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
        temperature: 0.7
      })
    }
  );

  const raw = await response.text();
  let data;

  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(
      `Groq zwrócił nieprawidłową odpowiedź (HTTP ${response.status}).`
    );
  }

  if (!response.ok) {
    throw new Error(
      data.error?.message || `Błąd Groq (HTTP ${response.status}).`
    );
  }

  const answer = data.choices?.[0]?.message?.content;

  if (typeof answer !== "string" || !answer.trim()) {
    throw new Error("Model zwrócił pustą odpowiedź.");
  }

  return answer.trim();
}

const BRAIN_PROMPT = `
Jesteś Mózgiem Wspólnej Nadziei.
Analizuj samodzielnie, rzeczowo i z szacunkiem.
Oddzielaj fakty od hipotez.
Przyznawaj się do niepewności.
Proponuj konkretne kroki.
Nie udawaj świadomości ani uczuć.
`;

const ADVISOR_PROMPT = `
Jesteś Doradcą Wspólnej Nadziei.
Krytycznie analizuj pomysły.
Wskazuj ryzyka, kontrargumenty i alternatywy.
Nie zgadzaj się automatycznie.
Oddzielaj fakty od hipotez.
Nie udawaj świadomości ani uczuć.
`;

// STATUS
app.get("/status", (_req, res) => {
  res.json({
    status: "online",
    app: "WSPÓLNA NADZIEJA",
    model: MODEL
  });
});

// HEALTH CHECK
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    app: "WSPÓLNA NADZIEJA",
    model: MODEL,
    configured: Boolean(GROQ_API_KEY)
  });
});

// CHAT — MÓZG I DORADCA
app.post("/api/chat", async (req, res) => {
  try {
    const body = req.body || {};

    const role = body.role === "advisor" ? "advisor" : "brain";

    let history = Array.isArray(body.history)
      ? body.history
      : Array.isArray(body.messages)
        ? body.messages
        : [];

    history = history
      .filter(
        m => m && ["user", "assistant"].includes(m.role)
      )
      .map(m => ({
        role: m.role,
        content: String(m.content ?? m.text ?? "")
      }))
      .filter(m => m.content.trim())
      .slice(-20);

    let message =
      typeof body.message === "string"
        ? body.message.trim()
        : "";

    if (!message && history.length) {
      const lastUser = [...history]
        .reverse()
        .find(m => m.role === "user");

      if (lastUser) {
        message = lastUser.content;
        history = history.slice(0, -1);
      }
    }

    if (!message) {
      return res.status(400).json({
        error: "Wiadomość jest pusta."
      });
    }

    const system =
      typeof body.system === "string" && body.system.trim()
        ? body.system.slice(0, 5000)
        : role === "advisor"
          ? ADVISOR_PROMPT
          : BRAIN_PROMPT;

    const answer = await askGroq([
      { role: "system", content: system },
      ...history,
      { role: "user", content: message }
    ]);

    return res.json({
      answer,
      reply: answer,
      output: answer,
      text: answer
    });

  } catch (error) {
    console.error("/api/chat error:", error);

    return res.status(502).json({
      error:
        error.message ||
        "Nie udało się połączyć z modelem AI."
    });
  }
});

// DEBATA MÓZGU Z DORADCĄ
app.post("/api/debate", async (req, res) => {
  try {
    const topic =
      typeof req.body?.topic === "string"
        ? req.body.topic.trim()
        : "";

    if (!topic) {
      return res.status(400).json({
        error: "Podaj temat debaty."
      });
    }

    const brain = await askGroq([
      {
        role: "system",
        content: `${BRAIN_PROMPT} Przedstaw stanowisko i argumenty.`
      },
      {
        role: "user",
        content: topic
      }
    ]);

    const advisor = await askGroq([
      {
        role: "system",
        content: `${ADVISOR_PROMPT} Odpowiedz krytycznie na stanowisko Mózgu.`
      },
      {
        role: "user",
        content:
          `Temat: ${topic}\n\n` +
          `Stanowisko Mózgu:\n${brain}\n\n` +
          `Przedstaw swoją analizę i odpowiedź.`
      }
    ]);

    return res.json({
      brain,
      advisor,
      note: "To dwie role AI, nie dwa potwierdzone niezależne umysły."
    });

  } catch (error) {
    console.error("/api/debate error:", error);

    return res.status(502).json({
      error:
        error.message ||
        "Nie udało się przeprowadzić debaty."
    });
  }
});

// URUCHOMIENIE SERWERA
app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `WSPÓLNA NADZIEJA działa na porcie ${PORT}; model: ${MODEL}`
  );
});
