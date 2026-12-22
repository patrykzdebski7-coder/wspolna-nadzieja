
const tabs = [...document.querySelectorAll("[data-tab]")];

const output = document.querySelector("#output");
const message = document.querySelector("#message");
const title = document.querySelector("#panelTitle");
const chatPanel = document.querySelector("#chatPanel");
const debatePanel = document.querySelector("#debatePanel");

const topic = document.querySelector("#topic");
const debateOutput = document.querySelector("#debateOutput");

let role = "brain";
let sending = false;
let debating = false;

// PAMIĘĆ ROZMÓW W PRZEGLĄDARCE

const STORAGE_KEY = "wspolna_nadzieja_chats_v1";

function loadChats() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

let chats = loadChats();

function saveChats() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
  } catch (error) {
    console.warn("Nie udało się zapisać lokalnej historii:", error);
  }
}

function getChat(currentRole) {
  if (!chats[currentRole]) {
    chats[currentRole] = {
      conversationId: crypto.randomUUID(),
      history: []
    };
  }

  return chats[currentRole];
}

// OBSŁUGA ODPOWIEDZI SERWERA

async function requestJSON(url, options) {
  const response = await fetch(url, options);

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || `Błąd serwera: ${response.status}`
    );
  }

  return data;
}

// ZMIANA ZAKŁADEK

tabs.forEach(btn => {
  btn.addEventListener("click", () => {
    if (sending || debating) return;

    role = btn.dataset.tab;

    tabs.forEach(b => {
      b.classList.toggle("active", b === btn);
    });

    const debate = role === "debate";

    chatPanel.hidden = debate;
    debatePanel.hidden = !debate;

    title.textContent =
      role === "brain" ? "Mózg" : "Doradca";

    if (!debate) {
      renderHistory();
    }
  });
});

// WYŚWIETLANIE HISTORII

function renderHistory() {
  const chat = getChat(role);

  output.replaceChildren();

  if (!chat.history.length) {
    output.textContent =
      role === "brain"
        ? "Witaj. Jestem Mózgiem Wspólnej Nadziei. Możemy rozpocząć rozmowę."
        : "Witaj. Jestem niezależnym Doradcą. Przedstaw mi swój problem lub pomysł.";

    return;
  }

  for (const item of chat.history) {
    const article = document.createElement("article");
    article.className = "answer";

    const heading = document.createElement("h3");
    heading.textContent =
      item.role === "user" ? "Ty" :
      role === "brain" ? "Mózg" : "Doradca";

    const paragraph = document.createElement("p");
    paragraph.textContent = item.content;

    article.append(heading, paragraph);
    output.append(article);
  }
}

// ROZMOWA Z AI

async function sendMessage() {
  if (sending || !message) return;

  const text = message.value.trim();

  if (!text) return;

  const chat = getChat(role);
  const currentRole = role;

  sending = true;
  message.disabled = true;

  const sendButton = document.querySelector("#send");

  if (sendButton) sendButton.disabled = true;

  chat.history.push({
    role: "user",
    content: text
  });

  saveChats();
  renderHistory();

  const loading = document.createElement("p");
  loading.textContent = "AI analizuje wiadomość...";
  loading.id = "loadingMessage";
  output.append(loading);

  message.value = "";

  try {
    const data = await requestJSON("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        role: currentRole,
        message: text,
        conversationId: chat.conversationId,
        history: chat.history.slice(-12)
      })
    });

    if (typeof data.answer !== "string") {
      throw new Error("Serwer nie zwrócił odpowiedzi AI.");
    }

    chat.conversationId =
      data.conversationId || chat.conversationId;

    chat.history.push({
      role: "assistant",
      content: data.answer
    });

    saveChats();
    renderHistory();

    if (data.database === false) {
      console.info("Rozmowa działa w trybie pamięci lokalnej.");
    }

  } catch (error) {
    chat.history.pop();

    saveChats();
    renderHistory();

    const errorBox = document.createElement("p");
    errorBox.className = "foot";
    errorBox.textContent =
      "Nie udało się uzyskać odpowiedzi: " + error.message;

    output.append(errorBox);

    message.value = text;

  } finally {
    sending = false;
    message.disabled = false;

    if (sendButton) sendButton.disabled = false;

    message.focus();
  }
}

document.querySelector("#send")
  ?.addEventListener("click", sendMessage);

// ENTER WYSYŁA WIADOMOŚĆ

message?.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

// DEBATA MÓZGU I DORADCY

document.querySelector("#startDebate")
  ?.addEventListener("click", async () => {

    if (debating) return;

    const debateTopic = topic.value.trim();

    if (!debateTopic) {
      debateOutput.textContent = "Wpisz temat debaty.";
      return;
    }

    debating = true;

    const button = document.querySelector("#startDebate");

    if (button) button.disabled = true;

    debateOutput.textContent =
      "Mózg i Doradca przygotowują stanowiska...";

    try {
      const data = await requestJSON("/api/debate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          topic: debateTopic
        })
      });

      debateOutput.replaceChildren();

      const results = [
        ["Mózg", data.brain],
        ["Doradca", data.advisor]
      ];

      for (const [heading, content] of results) {
        const article = document.createElement("article");
        article.className = "answer";

        const h = document.createElement("h3");
        h.textContent = heading;

        const p = document.createElement("p");
        p.textContent = content || "Brak odpowiedzi.";

        article.append(h, p);
        debateOutput.append(article);
      }

      const note = document.createElement("p");
      note.className = "foot";
      note.textContent =
        data.note ||
        "Debata zakończona. Porównaj argumenty obu stanowisk.";

      debateOutput.append(note);

    } catch (error) {
      debateOutput.textContent =
        "Nie udało się przeprowadzić debaty: " +
        error.message;

    } finally {
      debating = false;

      if (button) button.disabled = false;
    }
  });

// ROZPOCZĘCIE

renderHistory();

console.log("Wspólna Nadzieja: frontend uruchomiony.");
