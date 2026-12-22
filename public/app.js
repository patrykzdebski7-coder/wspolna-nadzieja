(() => {
  "use strict";
  const tabs = [...document.querySelectorAll("[data-tab]")];
  const output = document.querySelector("#output");
  const message = document.querySelector("#message");
  const title = document.querySelector("#panelTitle");
  const chatPanel = document.querySelector("#chatPanel");
  const debatePanel = document.querySelector("#debatePanel");
  const topic = document.querySelector("#topic");
  const debateOutput = document.querySelector("#debateOutput");
  const sendButton = document.querySelector("#send");
  const debateButton = document.querySelector("#startDebate");
  if (!output || !message || !chatPanel || !debatePanel || !sendButton) {
    console.error("Wspólna Nadzieja: brak wymaganych elementów strony."); return;
  }

  const STORAGE_KEY = "wspolna_nadzieja_chats_v2";
  let role = "brain", sending = false, debating = false;
  let chats = loadChats();

  function loadChats() {
    try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); return value && typeof value === "object" ? value : {}; }
    catch { return {}; }
  }
  function saveChats() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(chats)); }
    catch (error) { console.warn("Historia lokalna nie została zapisana:", error); }
  }
  function getChat(name) {
    if (!chats[name] || !Array.isArray(chats[name].history)) {
      chats[name] = { conversationId: makeId(), history: [] };
    }
    if (!chats[name].conversationId) chats[name].conversationId = makeId();
    return chats[name];
  }
  function makeId() {
    return (globalThis.crypto?.randomUUID?.() || ("wn-" + Date.now() + "-" + Math.random().toString(36).slice(2)));
  }
  async function requestJSON(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Błąd serwera HTTP ${response.status}`);
    return data;
  }
  function renderHistory() {
    const chat = getChat(role);
    output.replaceChildren();
    if (!chat.history.length) {
      output.textContent = role === "brain"
        ? "Witaj. Jestem Mózgiem Wspólnej Nadziei. Możemy rozpocząć rozmowę."
        : "Witaj. Jestem niezależnym Doradcą. Przedstaw mi problem lub pomysł.";
      return;
    }
    for (const item of chat.history) {
      const article = document.createElement("article"); article.className = "answer";
      const heading = document.createElement("h3");
      heading.textContent = item.role === "user" ? "Ty" : (role === "brain" ? "Mózg" : "Doradca");
      const paragraph = document.createElement("p"); paragraph.textContent = item.content;
      article.append(heading, paragraph); output.append(article);
    }
    output.scrollTop = output.scrollHeight;
  }
  function setBusy(value) {
    sending = value; message.disabled = value; sendButton.disabled = value;
    tabs.forEach(tab => { tab.disabled = value || debating; });
  }
  async function sendMessage() {
    if (sending || debating) return;
    const text = message.value.trim(); if (!text) return;
    const currentRole = role, chat = getChat(currentRole);
    const userItem = { role: "user", content: text };
    chat.history.push(userItem); saveChats(); renderHistory(); message.value = "";
    setBusy(true);
    const loading = document.createElement("p"); loading.className = "foot";
    loading.textContent = "AI analizuje wiadomość…"; output.append(loading);
    try {
      // Historia nie zawiera ostatniej wiadomości — wysyłamy ją tylko raz.
      const history = chat.history.slice(0, -1).slice(-12);
      const data = await requestJSON("/api/chat", {
        method: "POST",
        body: JSON.stringify({ role: currentRole, message: text, history, conversationId: chat.conversationId })
      });
      if (typeof data.answer !== "string" || !data.answer.trim()) throw new Error("Serwer nie zwrócił odpowiedzi AI.");
      chat.history.push({ role: "assistant", content: data.answer });
      chat.database = data.database === true; saveChats();
    } catch (error) {
      const index = chat.history.indexOf(userItem); if (index !== -1) chat.history.splice(index, 1);
      message.value = text;
      const errorBox = document.createElement("p"); errorBox.className = "error";
      errorBox.textContent = "Nie udało się uzyskać odpowiedzi: " + error.message; output.append(errorBox);
      saveChats();
    } finally { setBusy(false); renderHistory(); message.focus(); }
  }

  tabs.forEach(button => button.addEventListener("click", () => {
    if (sending || debating) return;
    role = button.dataset.tab;
    tabs.forEach(tab => tab.classList.toggle("active", tab === button));
    const isDebate = role === "debate";
    chatPanel.hidden = isDebate; debatePanel.hidden = !isDebate;
    if (title && !isDebate) title.textContent = role === "brain" ? "Mózg" : "Doradca";
    if (!isDebate) renderHistory();
  }));
  sendButton.addEventListener("click", sendMessage);
  message.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendMessage(); }
  });

  if (debateButton && topic && debateOutput) {
    debateButton.addEventListener("click", async () => {
      if (debating || sending) return;
      const debateTopic = topic.value.trim();
      if (!debateTopic) { debateOutput.textContent = "Wpisz temat debaty."; return; }
      debating = true; debateButton.disabled = true; tabs.forEach(tab => { tab.disabled = true; });
      debateOutput.textContent = "Mózg i Doradca przygotowują stanowiska…";
      try {
        const data = await requestJSON("/api/debate", { method: "POST", body: JSON.stringify({ topic: debateTopic }) });
        debateOutput.replaceChildren();
        for (const [heading, content] of [["Mózg", data.brain], ["Doradca", data.advisor]]) {
          const article = document.createElement("article"); article.className = "answer";
          const h = document.createElement("h3"); h.textContent = heading;
          const p = document.createElement("p"); p.textContent = content || "Brak odpowiedzi.";
          article.append(h, p); debateOutput.append(article);
        }
        const note = document.createElement("p"); note.className = "foot"; note.textContent = data.note || "Debata zakończona.";
        debateOutput.append(note);
      } catch (error) { debateOutput.textContent = "Nie udało się przeprowadzić debaty: " + error.message; }
      finally { debating = false; debateButton.disabled = false; tabs.forEach(tab => { tab.disabled = false; }); }
    });
  }

  async function restoreServerHistory() {
    for (const name of ["brain", "advisor"]) {
      const chat = getChat(name);
      try {
        const data = await requestJSON("/api/conversations/" + encodeURIComponent(chat.conversationId));
        if (data.database && Array.isArray(data.history) && data.history.length && chat.history.length === 0) {
          chat.history = data.history; chat.database = true; saveChats();
        }
      } catch (error) { console.warn("Przywracanie historii serwerowej:", error.message); }
    }
    renderHistory();
  }
  renderHistory();
  restoreServerHistory();
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(error => console.warn("PWA: service worker nie został uruchomiony:", error));
    });
  }
  console.log("Wspólna Nadzieja: frontend uruchomiony.");
})();
