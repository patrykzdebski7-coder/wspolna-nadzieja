
(() => {
  "use strict";

  const app = document.getElementById("app");
  if (!app) return;

  app.innerHTML = `
    <header>
      <h1>Wspólna Nadzieja</h1>
      <p>Miejsce wspólnego myślenia</p>
      <p id="status">System gotowy</p>
    </header>

    <nav>
      <button data-tab="brain">Mózg</button>
      <button data-tab="advisor">Doradca</button>
      <button data-tab="debate">Debata</button>
      <button data-tab="studio">Studio</button>
    </nav>

    <main>
      <h2 id="panelTitle">Mózg Wspólnej Nadziei</h2>

      <div id="output"
        style="min-height:200px;padding:12px;background:#eee;color:#111;overflow:auto;white-space:pre-wrap">
      </div>

      <section id="chatPanel">
        <textarea id="message" placeholder="Napisz wiadomość..." rows="3"></textarea>
        <button id="send">Wyślij</button>
        <button id="micButton">🎙 Mikrofon</button>
        <button id="stopVoice">Zatrzymaj głos</button>
        <button id="clearChat">Wyczyść rozmowę</button>
      </section>

      <section id="debatePanel" hidden>
        <textarea id="topic" placeholder="Wpisz temat debaty..." rows="3"></textarea>
        <button id="startDebate">Rozpocznij debatę</button>
      </section>

      <section id="studioPanel" hidden>
        <h2>Studio Kreatywne</h2>
        <p>Tworzenie koncepcji z pomocą AI.</p>

        <select id="studioType">
          <option value="image">Koncepcja obrazu</option>
          <option value="video">Scenariusz wideo</option>
          <option value="character">Projekt postaci</option>
          <option value="story">Historia lub opowiadanie</option>
        </select>

        <textarea id="studioPrompt" rows="4"
          placeholder="Opisz swój pomysł..."></textarea>

        <button id="createStudio">Przygotuj koncepcję</button>
      </section>
    </main>
  `;

  const $ = id => document.getElementById(id);

  const output = $("output");
  const message = $("message");
  const status = $("status");

  const STORAGE_KEY = "wspolna_nadzieja_history_v13";

  let role = "brain";
  let busy = false;
  let recognition = null;

  const titles = {
    brain: "Mózg Wspólnej Nadziei",
    advisor: "Doradca Wspólnej Nadziei",
    debate: "Debata Mózgu i Doradcy",
    studio: "Studio Kreatywne"
  };

  function setStatus(text) {
    status.textContent = text;
  }

  function loadHistory() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY));

      const valid = value =>
        Array.isArray(value)
          ? value.filter(item =>
              item &&
              ["user", "assistant"].includes(item.role) &&
              typeof item.content === "string"
            ).slice(-100)
          : [];

      return {
        brain: valid(data?.brain),
        advisor: valid(data?.advisor)
      };
    } catch {
      return { brain: [], advisor: [] };
    }
  }

  const conversations = loadHistory();

  function saveHistory() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(conversations)
      );
    } catch {
      setStatus("Nie udało się zapisać historii.");
    }
  }

  function setBusy(value) {
    busy = value;
    $("send").disabled = value;
    $("startDebate").disabled = value;
    $("createStudio").disabled = value;

    $("send").textContent = value ? "AI myśli..." : "Wyślij";
  }

  function addMessage(author, content, type = "assistant") {
    const article = document.createElement("article");

    article.style.cssText =
      "padding:12px;margin:10px 0;border-radius:10px;background:" +
      (type === "user" ? "#dcecff" : "#f2f2f2");

    const heading = document.createElement("strong");
    heading.textContent = author;

    const body = document.createElement("div");
    body.style.cssText = "white-space:pre-wrap;margin-top:8px";
    body.textContent = content;

    article.append(heading, body);

    if (type === "assistant") {
      const speak = document.createElement("button");
      speak.textContent = "🔊 Odczytaj";
      speak.addEventListener("click", () => speakText(content));
      article.appendChild(speak);
    }

    output.appendChild(article);
    output.scrollTop = output.scrollHeight;
  }

  function renderConversation() {
    output.replaceChildren();

    const history = conversations[role];

    if (!history.length) {
      addMessage(
        "SYSTEM",
        role === "brain"
          ? "Mózg Wspólnej Nadziei jest gotowy do rozmowy."
          : "Doradca jest gotowy do niezależnej analizy.",
        "assistant"
      );
      return;
    }

    history.forEach(item => {
      addMessage(
        item.role === "user"
          ? "TY"
          : role === "brain" ? "MÓZG" : "DORADCA",
        item.content,
        item.role
      );
    });
  }

  async function sendMessage() {
    if (busy) return;

    const text = message.value.trim();
    if (!text) return;

    const history = conversations[role];
    const previousHistory = history.slice(-12);

    history.push({ role: "user", content: text });
    saveHistory();
    renderConversation();

    message.value = "";
    setBusy(true);
    setStatus("Łączenie z AI...");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          message: text,
          history: previousHistory
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Błąd serwera.");
      }

      if (typeof data.answer !== "string") {
        throw new Error("Nieprawidłowa odpowiedź AI.");
      }

      history.push({
        role: "assistant",
        content: data.answer
      });

      saveHistory();
      renderConversation();
      setStatus("AI odpowiedziało.");

    } catch (error) {
      addMessage("BŁĄD", error.message);
      setStatus("Problem z połączeniem.");
    } finally {
      setBusy(false);
    }
  }

  function switchTab(tab) {
    if (busy) return;

    if (!["brain", "advisor", "debate", "studio"].includes(tab)) {
      return;
    }

    role = tab;

    $("chatPanel").hidden =
      tab === "debate" || tab === "studio";

    $("debatePanel").hidden = tab !== "debate";
    $("studioPanel").hidden = tab !== "studio";

    $("panelTitle").textContent = titles[tab];

    if (tab === "brain" || tab === "advisor") {
      renderConversation();
    } else {
      output.replaceChildren();
    }

    setStatus("Aktywna sekcja: " + titles[tab]);
  }

  document.querySelectorAll("[data-tab]").forEach(button => {
    button.addEventListener("click", () => {
      switchTab(button.dataset.tab);
    });
  });

  $("send").addEventListener("click", sendMessage);

  message.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  $("clearChat").addEventListener("click", () => {
    if (busy) return;

    if (!confirm("Czy wyczyścić historię tej rozmowy?")) {
      return;
    }

    conversations[role] = [];
    saveHistory();
    renderConversation();
    setStatus("Historia wyczyszczona.");
  });

  $("startDebate").addEventListener("click", async () => {
    if (busy) return;

    const topic = $("topic").value.trim();

    if (!topic) {
      alert("Wpisz temat debaty.");
      return;
    }

    setBusy(true);
    setStatus("Mózg i Doradca analizują temat...");
    output.textContent = "Trwa przygotowywanie debaty...";

    try {
      const response = await fetch("/api/debate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Błąd debaty.");
      }

      output.replaceChildren();

      addMessage("TEMAT DEBATY", topic);
      addMessage("MÓZG", data.brain);
      addMessage("DORADCA", data.advisor);

      if (data.note) {
        addMessage("INFORMACJA", data.note);
      }

      setStatus("Debata zakończona.");

    } catch (error) {
      output.textContent = "BŁĄD: " + error.message;
      setStatus("Błąd debaty.");
    } finally {
      setBusy(false);
    }
  });

  $("createStudio").addEventListener("click", async () => {
    if (busy) return;

    const prompt = $("studioPrompt").value.trim();
    const type = $("studioType").value;

    if (!prompt) {
      alert("Opisz swój pomysł.");
      return;
    }

    const instructions = {
      image:
        "Przygotuj szczegółową koncepcję obrazu. Opisz kompozycję, styl, oświetlenie, kolory i gotowy prompt dla generatora obrazów.",

      video:
        "Przygotuj scenariusz wideo z opisem scen, ujęć kamery, ruchu, atmosfery i dźwięku.",

      character:
        "Stwórz szczegółowy projekt postaci: wygląd, osobowość, historię, umiejętności i charakterystyczne cechy.",

      story:
        "Stwórz ciekawą historię z fabułą, bohaterami, dialogami i zakończeniem."
    };

    setBusy(true);
    setStatus("Studio Kreatywne pracuje...");
    output.textContent = "Przygotowywanie koncepcji...";

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "brain",
          message:
            instructions[type] +
            "\n\nPomysł użytkownika:\n" + prompt,
          history: []
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Błąd Studio.");
      }

      output.textContent = data.answer;

      setStatus(
        "Koncepcja gotowa. Obrazy i filmy wymagają osobnej integracji."
      );

    } catch (error) {
      output.textContent = "BŁĄD: " + error.message;
      setStatus("Błąd Studio.");
    } finally {
      setBusy(false);
    }
  });

  function speakText(text) {
    if (!("speechSynthesis" in window)) {
      alert("Przeglądarka nie obsługuje odczytywania mowy.");
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "pl-PL";
    utterance.rate = 1;

    const voices = window.speechSynthesis.getVoices();
    const polishVoice = voices.find(voice =>
      voice.lang && voice.lang.toLowerCase().startsWith("pl")
    );

    if (polishVoice) {
      utterance.voice = polishVoice;
    }

    window.speechSynthesis.speak(utterance);
  }

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = "pl-PL";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setStatus("Słucham...");

    recognition.onresult = event => {
      const transcript = event.results[0][0].transcript;
      message.value = (message.value + " " + transcript).trim();
      message.focus();
      setStatus("Rozpoznano mowę. Możesz wysłać wiadomość.");
    };

    recognition.onerror = event => {
      setStatus("Problem z mikrofonem: " + event.error);
    };

    recognition.onend = () => {
      if (!busy) setStatus("System gotowy.");
    };
  }

  $("micButton").addEventListener("click", () => {
    if (!recognition) {
      alert(
        "Rozpoznawanie mowy nie jest obsługiwane. Spróbuj Chrome na Androidzie."
      );
      return;
    }

    try {
      recognition.start();
    } catch {
      setStatus("Mikrofon jest już uruchomiony.");
    }
  });

  $("stopVoice").addEventListener("click", () => {
    if (recognition) recognition.stop();

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    setStatus("Głos zatrzymany.");
  });

  renderConversation();
  setStatus("Wspólna Nadzieja 1.3 gotowa.");

})();
