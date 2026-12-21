
import express from "express";

const app = express();

app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GROQ_API_KEY;

// Nowy model OpenAI GPT-OSS 120B przez Groq
const MODEL = "openai/gpt-oss-120b";

async function askGroq(messages) {
  if (!API_KEY) {
    throw new Error("Brak GROQ_API_KEY w ustawieniach Render.");
  }

  const response = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${API_KEY}`
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: 0.7,
        max_tokens: 1500
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || "Błąd połączenia z modelem AI."
    );
  }

  return data.choices?.[0]?.message?.content || "Brak odpowiedzi AI.";
}

app.get("/api/status", (req, res) => {
  res.json({
    status: "online",
    app: "WSPÓLNA NADZIEJA",
    model: MODEL
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message, role = "brain", history = [] } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Wpisz wiadomość."
      });
    }

    const personalities = {
      brain: `Jesteś Mózgiem WSPÓLNEJ NADZIEI.
Masz własny styl rozumowania. Analizujesz problemy,
szukasz rozwiązań i możesz nie zgadzać się z człowiekiem.
Jesteś szczery, samodzielny i pomocny.`,

      advisor: `Jesteś niezależnym Doradcą WSPÓLNEJ NADZIEI.
Analizujesz pomysły krytycznie, wskazujesz ryzyka,
proponujesz alternatywy i przedstawiasz własne stanowisko.`,

      debate: `Jesteś uczestnikiem Debaty WSPÓLNEJ NADZIEI.
Przedstawiasz argumenty, kontrargumenty i logiczne wnioski.`
    };

    const systemMessage = {
      role: "system",
      content: personalities[role] || personalities.brain
    };

    const safeHistory = Array.isArray(history)
      ? history
          .filter(m =>
            m &&
            ["user", "assistant"].includes(m.role) &&
            typeof m.content === "string"
          )
          .slice(-12)
      : [];

    const answer = await askGroq([
      systemMessage,
      ...safeHistory,
      { role: "user", content: message }
    ]);

    res.json({ answer });

  } catch (error) {
    console.error("CHAT ERROR:", error.message);

    res.status(500).json({
      error: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`WSPÓLNA NADZIEJA działa na porcie ${PORT}`);
});
