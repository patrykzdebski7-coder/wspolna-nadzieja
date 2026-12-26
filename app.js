(() => {
  "use strict";
  const tabs = [...document.querySelectorAll("[data-tab]")];
  const output = document.querySelector("#output");
  const message = document.querySelector("#message");
  const title = document.querySelector("#panelTitle");
  const chatPanel = document.querySelector("#chatPanel");
  const debatePanel = document.querySelector("#debatePanel");
  const councilPanel = document.querySelector("#councilPanel");
  const studioPanel = document.querySelector("#studioPanel");
  const worldPanel = document.querySelector("#worldPanel");
  const topic = document.querySelector("#topic");
  const debateOutput = document.querySelector("#debateOutput");
  const sendButton = document.querySelector("#send");
  const debateButton = document.querySelector("#startDebate");
  if (!output || !message || !chatPanel || !debatePanel || !sendButton) {
    console.error("Wspólna Nadzieja: brak wymaganych elementów strony."); return;
  }

  const STORAGE_KEY = "wspolna_nadzieja_chats_v2";
  let role = "world", sending = false, debating = false;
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
      chats[name] = { conversationId: makeId(), history: [], archives: [] };
    }
    if (!chats[name].conversationId) chats[name].conversationId = makeId();
    if (!Array.isArray(chats[name].archives)) chats[name].archives = [];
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
      renderChatArchives();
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
    renderChatArchives();
  }
  const chatMode = document.querySelector("#chatMode");
  const chatArchive = document.querySelector("#chatArchive");
  const newChatButton = document.querySelector("#newChat");
  const exportChatButton = document.querySelector("#exportChat");
  const chatStatus = document.querySelector("#chatStatus");

  function renderChatArchives() {
    if (!chatArchive) return;
    const chat = getChat(role);
    const activeId = chat.conversationId;
    chatArchive.replaceChildren();
    const current = document.createElement("option");
    current.value = activeId;
    current.textContent = "Bieżąca rozmowa";
    chatArchive.append(current);
    chat.archives.forEach(item => {
      const option = document.createElement("option");
      option.value = item.conversationId;
      option.textContent = item.title || "Archiwalna rozmowa";
      chatArchive.append(option);
    });
    chatArchive.value = activeId;
  }
  function conversationTitle(history) {
    const first = history.find(item => item.role === "user" && item.content);
    return (first?.content || "Nowa rozmowa").replace(/\s+/g, " ").slice(0, 42);
  }
  function archiveCurrentChat() {
    const current = getChat(role);
    if (!current.history.length) return;
    current.archives = current.archives.filter(item => item.conversationId !== current.conversationId);
    current.archives.unshift({
      conversationId: current.conversationId,
      history: current.history,
      title: conversationTitle(current.history),
      savedAt: new Date().toISOString()
    });
    current.archives = current.archives.slice(0, 20);
  }
  function startNewChat() {
    if (sending || debating) return;
    archiveCurrentChat();
    const archives = getChat(role).archives;
    chats[role] = { conversationId: makeId(), history: [], archives };
    saveChats(); renderHistory(); renderChatArchives();
    if (chatStatus) chatStatus.textContent = "Nowa rozmowa — poprzednia została zachowana w archiwum.";
    message.focus();
  }
  async function switchChat(conversationId) {
    if (sending || debating || !conversationId) return;
    const selectedRole = role;
    const current = getChat(selectedRole);
    if (conversationId === current.conversationId) return;
    const selected = current.archives.find(item => item.conversationId === conversationId);
    if (!selected) return;
    let restoredHistory = selected.history;
    if (chatStatus) chatStatus.textContent = "Przywracanie rozmowy…";
    try {
      const data = await requestJSON("/api/conversations/" + encodeURIComponent(conversationId));
      if (data.database && data.role === selectedRole && Array.isArray(data.history) && data.history.length >= restoredHistory.length) {
        restoredHistory = data.history;
      }
    } catch (error) {
      console.warn("Nie udało się odświeżyć archiwum z PostgreSQL:", error.message);
    }
    if (sending || debating || role !== selectedRole) return;
    archiveCurrentChat();
    const archives = getChat(role).archives.filter(item => item.conversationId !== conversationId);
    chats[role] = { conversationId: selected.conversationId, history: restoredHistory, archives };
    saveChats(); renderHistory(); renderChatArchives();
    if (chatStatus) chatStatus.textContent = "Przywrócono rozmowę z archiwum" + (restoredHistory !== selected.history ? " (zsynchronizowano z PostgreSQL)." : ".");
  }
  function exportCurrentChat() {
    const chat = getChat(role);
    if (!chat.history.length) {
      if (chatStatus) chatStatus.textContent = "Ta rozmowa jest jeszcze pusta.";
      return;
    }
    const transcript = chat.history.map(item => (item.role === "user" ? "TY" : role === "brain" ? "MÓZG" : "DORADCA") + "\n" + item.content).join("\n\n");
    const blob = new Blob([transcript], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "nadzieja-ai-rozmowa-" + new Date().toISOString().slice(0,10) + ".txt";
    link.click(); URL.revokeObjectURL(url);
    if (chatStatus) chatStatus.textContent = "Rozmowa została wyeksportowana do pliku TXT.";
  }
  newChatButton?.addEventListener("click", startNewChat);
  exportChatButton?.addEventListener("click", exportCurrentChat);
  chatArchive?.addEventListener("change", () => switchChat(chatArchive.value));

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
        body: JSON.stringify({ role: currentRole, message: text, history, conversationId: chat.conversationId, mode: chatMode?.value || "balanced" })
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
    const isWorld = role === "world", isDebate = role === "debate", isCouncil = role === "council", isStudio = role === "studio", isBusiness = role === "business";
    document.body.dataset.theme = role;
    if (worldPanel) worldPanel.hidden = !isWorld;
    chatPanel.hidden = isWorld || isDebate || isCouncil || isStudio || isBusiness; debatePanel.hidden = !isDebate;
    if (councilPanel) councilPanel.hidden = !isCouncil;
    if (studioPanel) studioPanel.hidden = !isStudio;
    const businessPanel = document.querySelector("#businessPanel");
    if (businessPanel) businessPanel.hidden = !isBusiness;
    if (title && !isWorld && !isDebate && !isCouncil && !isStudio && !isBusiness) title.textContent = role === "brain" ? "Mózg" : "Doradca";
    if (!isWorld && !isDebate && !isCouncil && !isStudio && !isBusiness) renderHistory();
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



  // Full cognitive council: owner-gated endpoint; the token is never persisted.
  const councilButton = document.querySelector("#runCouncil");
  const councilToken = document.querySelector("#councilOwnerToken");
  const councilTopic = document.querySelector("#councilTopic");
  const councilContext = document.querySelector("#councilContext");
  const councilDeep = document.querySelector("#councilDeep");
  const councilOutput = document.querySelector("#councilOutput");
  if (councilButton && councilToken && councilTopic && councilContext && councilOutput) {
    councilButton.addEventListener("click", async () => {
      if (debating || sending) return;
      const ownerKey = councilToken.value.trim();
      const topicText = councilTopic.value.trim();
      if (!ownerKey) { councilOutput.textContent = "Wprowadź klucz właściciela."; return; }
      if (!topicText) { councilOutput.textContent = "Wpisz temat dla Rady."; return; }
      debating = true; councilButton.disabled = true;
      tabs.forEach(tab => { tab.disabled = true; });
      councilOutput.textContent = "Rada pracuje: analiza, recenzja, audyt i wzajemna nauka…";
      try {
        const data = await requestJSON("/api/agent/council", {
          method: "POST",
          headers: { "x-owner-token": ownerKey },
          body: JSON.stringify({ topic: topicText, context: councilContext.value.trim(), deepDialogue: councilDeep?.checked === true })
        });
        councilOutput.replaceChildren();
        const summary = document.createElement("article"); summary.className = "answer";
        const heading = document.createElement("h3"); heading.textContent = "Synteza Mózgu";
        const paragraph = document.createElement("p"); paragraph.textContent = data.summary || "Brak syntezy.";
        summary.append(heading, paragraph); councilOutput.append(summary);
        for (const turn of (Array.isArray(data.turns) ? data.turns : [])) {
          const article = document.createElement("article"); article.className = "answer";
          const h = document.createElement("h3");
          h.textContent = [turn.role, turn.stage].filter(Boolean).join(" · ") || "Wypowiedź Rady";
          const p = document.createElement("p"); p.textContent = turn.content || "";
          article.append(h, p); councilOutput.append(article);
        }
        const note = document.createElement("p"); note.className = "foot";
        note.textContent = (data.modelIndependence || "Niezależność modeli nie została potwierdzona.") +
          (data.correlationId ? " Identyfikator sesji: " + data.correlationId : "");
        councilOutput.append(note);
        councilToken.value = "";
      } catch (error) {
        councilOutput.textContent = "Rada nie została uruchomiona: " + error.message;
      } finally {
        councilToken.value = "";
        debating = false; councilButton.disabled = false;
        tabs.forEach(tab => { tab.disabled = false; });
      }
    });
  }

  // Studio: szkicownik, eksport obrazów i animacja z klatek.
  const canvas = document.querySelector("#drawingCanvas");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    const color = document.querySelector("#drawColor");
    const size = document.querySelector("#brushSize");
    const status = document.querySelector("#studioStatus");
    const frames = [];
    let drawing = false, erase = false, playing = false;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    function point(event) {
      const rect = canvas.getBoundingClientRect();
      return { x: (event.clientX - rect.left) * canvas.width / rect.width,
        y: (event.clientY - rect.top) * canvas.height / rect.height };
    }
    canvas.addEventListener("pointerdown", event => {
      drawing = true; canvas.setPointerCapture(event.pointerId);
      const p = point(event); ctx.beginPath(); ctx.moveTo(p.x, p.y);
    });
    canvas.addEventListener("pointermove", event => {
      if (!drawing) return;
      const p = point(event); ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.lineWidth = Number(size.value); ctx.strokeStyle = erase ? "#ffffff" : color.value;
      ctx.lineTo(p.x, p.y); ctx.stroke();
    });
    const stopDraw = () => { drawing = false; ctx.closePath(); };
    canvas.addEventListener("pointerup", stopDraw); canvas.addEventListener("pointercancel", stopDraw);
    document.querySelector("#eraser")?.addEventListener("click", () => { erase = !erase; status.textContent = erase ? "Gumka aktywna." : "Pędzel aktywny."; });
    document.querySelector("#clearCanvas")?.addEventListener("click", () => { ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height); });
    document.querySelector("#saveImage")?.addEventListener("click", () => {
      const link=document.createElement("a");link.download="wspolna-nadzieja-obraz.png";link.href=canvas.toDataURL("image/png");link.click();
      status.textContent="Obraz PNG zapisany.";
    });
    const frameList=document.querySelector("#frameList");
    function renderFrames() {
      frameList.replaceChildren();
      if (!frames.length) { frameList.textContent="Nie dodano jeszcze klatek."; return; }
      frames.forEach((frame,index)=>{const img=document.createElement("img");img.className="frame-thumb";img.src=frame;img.alt="Klatka "+(index+1);img.title="Klatka "+(index+1);frameList.append(img);});
    }
    document.querySelector("#addFrame")?.addEventListener("click",()=>{frames.push(canvas.toDataURL("image/png"));renderFrames();status.textContent="Dodano klatkę "+frames.length+".";});
    function drawFrame(data) { return new Promise(resolve=>{const img=new Image();img.onload=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);resolve();};img.src=data;});}
    document.querySelector("#playFrames")?.addEventListener("click",async()=>{
      if(playing||!frames.length){status.textContent=frames.length?"Animacja już trwa.":"Najpierw dodaj klatki.";return;}
      playing=true;status.textContent="Odtwarzanie animacji…";
      for(let i=0;i<frames.length&&playing;i++){await drawFrame(frames[i]);await new Promise(r=>setTimeout(r,500));}
      playing=false;status.textContent="Odtwarzanie zakończone.";
    });
    document.querySelector("#recordVideo")?.addEventListener("click",async()=>{
      if(frames.length<2){status.textContent="Dodaj co najmniej dwie klatki, aby utworzyć film.";return;}
      if(!canvas.captureStream||!window.MediaRecorder){status.textContent="Ta przeglądarka nie obsługuje nagrywania WebM.";return;}
      const button=document.querySelector("#recordVideo");button.disabled=true;playing=true;
      try{
        const stream=canvas.captureStream(2);const chunks=[];
        const mime=MediaRecorder.isTypeSupported("video/webm;codecs=vp9")?"video/webm;codecs=vp9":"video/webm";
        const recorder=new MediaRecorder(stream,{mimeType:mime});
        recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
        const finished=new Promise(resolve=>{recorder.onstop=resolve;});
        recorder.start();
        for(const frame of frames){await drawFrame(frame);await new Promise(r=>setTimeout(r,900));}
        recorder.stop();await finished;stream.getTracks().forEach(t=>t.stop());
        const blob=new Blob(chunks,{type:"video/webm"});const url=URL.createObjectURL(blob);
        const link=document.createElement("a");link.href=url;link.download="wspolna-nadzieja-animacja.webm";link.click();
        setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent="Film WebM został utworzony i pobrany.";
      }catch(error){status.textContent="Nie udało się utworzyć filmu: "+error.message;}
      finally{playing=false;button.disabled=false;}
    });
    document.querySelector("#makeStoryboard")?.addEventListener("click",async()=>{
      const prompt=document.querySelector("#videoPrompt").value.trim(),out=document.querySelector("#storyboardOutput");
      if(!prompt){out.textContent="Opisz pomysł na film.";return;}
      out.textContent="Mózg przygotowuje scenariusz…";
      try{const data=await requestJSON("/api/chat",{method:"POST",body:JSON.stringify({role:"brain",message:"Przygotuj krótki scenariusz filmu na podstawie pomysłu. Podziel na 4–6 ujęć. Dla każdego podaj obraz, ruch kamery i dźwięk. Na końcu dodaj gotowy prompt do generatora wideo. Pomysł: "+prompt,history:[]})});out.textContent=data.answer;}
      catch(error){out.textContent="Nie udało się przygotować scenariusza: "+error.message;}
    });
  }

  async function restoreServerHistory() {
    for (const name of ["brain", "advisor"]) {
      const chat = getChat(name);
      try {
        const data = await requestJSON("/api/conversations/" + encodeURIComponent(chat.conversationId));
        if (data.database && data.role === name && Array.isArray(data.history) && data.history.length >= chat.history.length && data.history.length > 0) {
          chat.history = data.history; chat.database = true; saveChats();
        }
      } catch (error) { console.warn("Przywracanie historii serwerowej:", error.message); }
    }
    renderHistory();
  }
  document.body.dataset.theme = "world";
  const talkAvatar = document.querySelector("#talkAvatar");
  const avatarSpeech = document.querySelector("#avatarSpeech");
  if (talkAvatar && avatarSpeech) talkAvatar.addEventListener("click", async () => {
    if (talkAvatar.disabled) return;
    const chat = getChat("brain");
    const prompt = "Przywitaj mnie jako przewodniczka Krainy Nadziei i zapytaj, co chciałbym dziś wspólnie zrobić.";
    talkAvatar.disabled = true;
    avatarSpeech.textContent = "Nadzieja zastanawia się, co Ci odpowiedzieć…";
    try {
      const history = chat.history.slice(-12);
      const data = await requestJSON("/api/chat", {
        method: "POST",
        body: JSON.stringify({ role: "brain", message: prompt, history, conversationId: chat.conversationId, mode: "balanced" })
      });
      if (typeof data.answer !== "string" || !data.answer.trim()) throw new Error("Brak odpowiedzi Mózgu.");
      chat.history.push({ role: "user", content: prompt });
      chat.history.push({ role: "assistant", content: data.answer });
      chat.database = data.database === true;
      saveChats();
      avatarSpeech.textContent = data.answer;
    } catch (error) {
      avatarSpeech.textContent = "Nie mogę teraz połączyć się z Mózgiem: " + error.message;
    } finally { talkAvatar.disabled = false; }
  });

  // Swobodne poruszanie przewodnikiem po mapie; pozycja jest lokalnie zapamiętywana.
  const worldPlayer = document.querySelector("#worldPlayer");
  const worldScene = document.querySelector(".world-scene");
  const moveButtons = [...document.querySelectorAll("[data-move]")];
  const worldPositionKey = "wspolna_nadzieja_world_position_v1";
  let worldPosition = { x: 48, y: 7 };
  try {
    const saved = JSON.parse(localStorage.getItem(worldPositionKey) || "null");
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
      worldPosition = { x: Math.max(5, Math.min(93, saved.x)), y: Math.max(3, Math.min(55, saved.y)) };
    }
  } catch { /* uszkodzony zapis nie blokuje świata */ }
  function paintWorldPlayer() {
    if (!worldPlayer) return;
    worldPlayer.style.left = worldPosition.x + "%";
    worldPlayer.style.bottom = worldPosition.y + "%";
  }
  function moveWorld(direction) {
    if (!worldPlayer || !worldPanel || worldPanel.hidden) return;
    const step = 4;
    if (direction === "left") worldPosition.x -= step;
    if (direction === "right") worldPosition.x += step;
    if (direction === "up") worldPosition.y += step;
    if (direction === "down") worldPosition.y -= step;
    worldPosition.x = Math.max(5, Math.min(93, worldPosition.x));
    worldPosition.y = Math.max(3, Math.min(55, worldPosition.y));
    worldPlayer.classList.add("is-moving");
    paintWorldPlayer();
    try { localStorage.setItem(worldPositionKey, JSON.stringify(worldPosition)); } catch {}
    window.clearTimeout(worldPlayer._moveTimer);
    worldPlayer._moveTimer = window.setTimeout(() => worldPlayer.classList.remove("is-moving"), 260);
    const zone = worldPosition.x < 29 ? "Ogród Współpracy" : worldPosition.x > 70 ? "Wieża Wiedzy" : "Centrum Nadziei";
    if (avatarSpeech) avatarSpeech.textContent = "Jesteśmy w pobliżu: " + zone + ". Możesz dalej eksplorować albo otworzyć jedną z lokacji poniżej.";
  }
  moveButtons.forEach(button => button.addEventListener("click", () => moveWorld(button.dataset.move)));
  document.addEventListener("keydown", event => {
    if (!worldPanel || worldPanel.hidden || /INPUT|TEXTAREA|SELECT/.test(event.target?.tagName || "")) return;
    const keys = { ArrowUp:"up", w:"up", W:"up", ArrowDown:"down", s:"down", S:"down",
      ArrowLeft:"left", a:"left", A:"left", ArrowRight:"right", d:"right", D:"right" };
    const direction = keys[event.key];
    if (!direction) return;
    event.preventDefault();
    moveWorld(direction);
  });
  paintWorldPlayer();

  renderHistory();
  restoreServerHistory();
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(error => console.warn("PWA: service worker nie został uruchomiony:", error));
    });
  }
  console.log("Wspólna Nadzieja: frontend uruchomiony.");
})();
