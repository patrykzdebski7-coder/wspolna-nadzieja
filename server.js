
import express from "express";

const app = express();

app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GROQ_API_KEY;
const MODEL = "openai/gpt-oss-120b";

async function askGroq(messages) {
  if (!API_KEY) {
    throw new Error("Brak GROQ_API_KEY w Render.");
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
      data.error?.message || `Groq HTTP ${response.status}`
    );
  }

  return data.choices?.[0]?.message?.content
    || "Brak odpowiedzi AI.";
}

const personalities = {
  brain: `Jesteś Mózgiem Wspólnej Nadziei.
Myślisz samodzielnie, analizujesz, tworzysz
rozwiązania i możesz nie zgadzać się z człowiekiem.
Uzasadniasz swoje stanowisko. Nie przytakujesz
automatycznie. Mówisz szczerze i odpowiedzialnie.`,

  advisor: `Jesteś niezależnym Doradcą Wspólnej Nadziei.
Krytycznie oceniasz pomysły Mózgu i człowieka.
Wskazujesz ryzyka, błędy i alternatywy.
Nie zgadzasz się tylko po to, żeby się spierać.`,

  debate: `Jesteś uczestnikiem debaty.
Przedstawiasz argumenty i logiczne wnioski.`
};

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/status", (req, res) => {
  res.json({
    status: "online",
    app: "WSPÓLNA NADZIEJA",
    model: MODEL,
    apiKeyConfigured: Boolean(API_KEY)
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message, role = "brain", history = [] } = req.body;

    if (typeof message !== "string" ||
        !message.trim() ||
        message.length > 10000) {
      return res.status(400).json({
        error: "Wiadomość jest pusta lub za długa."
      });
    }

    const selectedRole =
      ["brain", "advisor"].includes(role) ? role : "brain";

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
      {
        role: "system",
        content: personalities[selectedRole]
      },
      ...safeHistory,
      { role: "user", content: message.trim() }
    ]);

    res.json({ answer });

  } catch (error) {
    console.error("CHAT ERROR:", error.message);
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/debate", async (req, res) => {
  try {
    const { topic } = req.body;

    if (typeof topic !== "string" ||
        !topic.trim() ||
        topic.length > 5000) {
      return res.status(400).json({
        error: "Podaj prawidłowy temat debaty."
      });
    }

    const brainPromise = askGroq([
      {
        role: "system",
        content: personalities.brain
      },
      {
        role: "user",
        content: `Przedstaw własne stanowisko w debacie:
${topic.trim()}

Podaj argumenty, uzasadnienie i wniosek.`
      }
    ]);

    const advisorPromise = askGroq([
      {
        role: "system",
        content: personalities.advisor
      },
      {
        role: "user",
        content: `Niezależnie oceń temat:
${topic.trim()}

Przeanalizuj stanowisko, możliwe błędy,
kontrargumenty i alternatywne rozwiązania.`
      }
    ]);

    const [brain, advisor] = await Promise.all([
      brainPromise,
      advisorPromise
    ]);

    res.json({ brain, advisor });

  } catch (error) {
    console.error("DEBATE ERROR:", error.message);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(
    `WSPÓLNA NADZIEJA działa na porcie ${PORT}`
  );
});
