import express from "express";

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GROQ_API_KEY;

async function askGroq(messages) {
  if (!API_KEY) throw new Error("Brak GROQ_API_KEY po stronie serwera.");
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages,
      temperature: 0.7
    })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "Błąd dostawcy AI.");
  return data.choices?.[0]?.message?.content || "";
}

app.post("/api/chat", async (req, res) => {
  try {
    const { role, message, history = [] } = req.body || {};
    if (!["brain", "advisor"].includes(role) || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "Nieprawidłowe dane." });
    }
    const system = role === "brain"
      ? "Jesteś Mózgiem Wspólnej Nadziei. Analizuj samodzielnie, rzeczowo i z szacunkiem. Nie udawaj świadomości ani uczuć. Odróżniaj fakty od hipotez."
      : "Jesteś Doradcą Wspólnej Nadziei. Krytycznie analizuj pomysły, wskazuj ryzyka, kontrargumenty i alternatywy. Nie zgadzaj się automatycznie. Nie udawaj świadomości ani uczuć.";
    const safeHistory = Array.isArray(history) ? history.slice(-12).filter(m =>
      m && ["user", "assistant"].includes(m.role) && typeof m.content === "string"
    ) : [];
    const answer = await askGroq([
      { role: "system", content: system },
      ...safeHistory,
      { role: "user", content: message }
    ]);
    res.json({ answer });
  } catch (e) {
    res.status(500).json({ error: e.message || "Nie udało się połączyć z AI." });
  }
});

app.post("/api/debate", async (req, res) => {
  try {
    const { topic } = req.body || {};
    if (typeof topic !== "string" || !topic.trim()) return res.status(400).json({ error: "Podaj temat debaty." });
    const brain = await askGroq([
      { role: "system", content: "Jesteś Mózgiem Wspólnej Nadziei. Przedstaw stanowisko i argumenty. Zaznacz niepewność." },
      { role: "user", content: topic }
    ]);
    const advisor = await askGroq([
      { role: "system", content: "Jesteś Doradcą Wspólnej Nadziei. Odpowiedz krytycznie na stanowisko Mózgu. Wskaż mocne i słabe strony, nie wymuszaj zgody." },
      { role: "user", content: `Temat: ${topic}\n\nStanowisko Mózgu:\n${brain}\n\nPrzedstaw swoją analizę i odpowiedź.` }
    ]);
    res.json({ brain, advisor, note: "To dwie role AI, nie dwa potwierdzone niezależne umysły." });
  } catch (e) {
    res.status(500).json({ error: e.message || "Nie udało się przeprowadzić debaty." });
  }
});

app.listen(PORT, () => console.log(`Wspólna Nadzieja działa na porcie ${PORT}`));
