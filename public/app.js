(() => {
  "use strict";
  const tabs = [...document.querySelectorAll("[data-tab]")];
  const output = document.querySelector("#output");
  const message = document.querySelector("#message");
  const title = document.querySelector("#panelTitle");
  const chatPanel = document.querySelector("#chatPanel");
  const debatePanel = document.querySelector("#debatePanel");
  const studioPanel = document.querySelector("#studioPanel");
  const avatarPanel = document.querySelector("#avatarPanel");
  const centerPanel = document.querySelector("#centerPanel");
  const worldPanel = document.querySelector("#worldPanel");
  const agentPanel = document.querySelector("#agentPanel");
  const collabPanel = document.querySelector("#collabPanel");
  const collabTopic = document.querySelector("#collabTopic");
  const collabOutput = document.querySelector("#collabOutput");
  const collabButton = document.querySelector("#startCollab");
  const topic = document.querySelector("#topic");
  const debateOutput = document.querySelector("#debateOutput");
  const sendButton = document.querySelector("#send");
  const chatVoiceToggle = document.querySelector("#chatVoiceToggle");
  const CHAT_VOICE_KEY = "wn_chat_voice_enabled_v1";
  let chatVoiceEnabled = false;
  try { chatVoiceEnabled = localStorage.getItem(CHAT_VOICE_KEY) === "true"; } catch {}
  const debateButton = document.querySelector("#startDebate");
  if (!output || !message || !chatPanel || !debatePanel || !sendButton) {
    console.error("Wspólna Nadzieja: brak wymaganych elementów strony."); return;
  }

  function updateChatVoiceButton() {
    if (!chatVoiceToggle) return;
    chatVoiceToggle.setAttribute("aria-pressed", String(chatVoiceEnabled));
    chatVoiceToggle.textContent = chatVoiceEnabled ? "♫ Głos włączony" : "♫ Włącz głos";
    chatVoiceToggle.classList.toggle("is-enabled", chatVoiceEnabled);
  }
  chatVoiceToggle?.addEventListener("click", () => {
    chatVoiceEnabled = !chatVoiceEnabled;
    try { localStorage.setItem(CHAT_VOICE_KEY, String(chatVoiceEnabled)); } catch {}
    updateChatVoiceButton();
    if (chatVoiceEnabled) window.WNAvatarSpeak?.("Cześć. Od teraz mogę czytać moje odpowiedzi na głos.");
    else window.WNAvatarStopSpeaking?.();
  });
  updateChatVoiceButton();

  const STORAGE_KEY = "wspolna_nadzieja_chats_v2";
  let role = "brain", sending = false, debating = false;
  let chats = loadChats();

  function loadChats() {
    try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); return value && typeof value === "object" ? value : {}; }
    catch { return {}; }
  }
  function saveChats() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(chats)); window.dispatchEvent(new Event("wn:chat-updated")); }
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

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    field.style.pointerEvents = "none";
    document.body.append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    if (!copied) throw new Error("Schowek jest niedostępny.");
  }

  function createCopyButton(content) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "copy-message";
    button.setAttribute("aria-label", "Kopiuj wiadomość");
    button.title = "Kopiuj wiadomość";
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"></rect><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"></path></svg>';
    button.addEventListener("click", async () => {
      try {
        await copyText(content);
        button.classList.add("copied");
        button.setAttribute("aria-label", "Skopiowano");
        button.title = "Skopiowano";
        button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"></path></svg>';
        window.setTimeout(() => {
          button.classList.remove("copied");
          button.setAttribute("aria-label", "Kopiuj wiadomość");
          button.title = "Kopiuj wiadomość";
          button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"></rect><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"></path></svg>';
        }, 1600);
      } catch (error) {
        button.title = "Nie udało się skopiować";
        button.setAttribute("aria-label", "Nie udało się skopiować");
        console.warn("Kopiowanie wiadomości:", error);
      }
    });
    return button;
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
      const welcome = document.createElement("div"); welcome.className = "chat-welcome";
      const mark = document.createElement("span"); mark.className = "chat-welcome-mark"; mark.textContent = role === "brain" ? "✦" : "☾";
      const title = document.createElement("h3"); title.textContent = role === "brain" ? "Cześć. Jestem Mózg." : "Cześć. Jestem Doradca.";
      const note = document.createElement("p"); note.textContent = role === "brain" ? "W czym mogę Ci dzisiaj pomóc?" : "Opowiedz mi o decyzji lub pomyśle. Ocenię go niezależnie i szczerze.";
      welcome.append(mark,title,note); output.append(welcome); return;
    }
    for (const item of chat.history) {
      const article = document.createElement("article"); article.className = "chat-message " + (item.role === "user" ? "from-user" : "from-assistant");
      const heading = document.createElement("div"); heading.className = "chat-message-author";
      heading.textContent = item.role === "user" ? "Ty" : (role === "brain" ? "Mózg" : "Doradca");
      const paragraph = document.createElement("p"); paragraph.textContent = item.content;
      const footer = document.createElement("div"); footer.className = "chat-message-tools"; footer.append(createCopyButton(item.content));
      article.append(heading,paragraph,footer);
      if (item.role === "assistant") {
        const previousUser = [...chat.history.slice(0, chat.history.indexOf(item))].reverse().find(entry => entry.role === "user");
        const feedbackMessage = item.feedbackMessage || previousUser?.content || "";
        const feedbackRole = role;
        if (feedbackMessage) {
          const feedback = document.createElement("div");
          feedback.className = "chat-feedback";
          if (item.feedbackSubmitted) {
            const saved = document.createElement("span");
            saved.className = "foot";
            saved.textContent = "Dziękuję — ocena odpowiedzi została zapisana (" + item.feedbackRating + "/5).";
            feedback.append(saved);
          } else {
            const prompt = document.createElement("span");
            prompt.className = "foot";
            prompt.textContent = "Czy ta odpowiedź była pomocna?";
            feedback.append(prompt);
            for (let rating = 1; rating <= 5; rating += 1) {
              const rate = document.createElement("button");
              rate.type = "button";
              rate.className = "feedback-rating";
              rate.textContent = String(rating);
              rate.setAttribute("aria-label", "Oceń odpowiedź na " + rating + " z 5");
              rate.addEventListener("click", async () => {
                if (rate.disabled || item.feedbackSubmitted) return;
                feedback.querySelectorAll("button").forEach(button => { button.disabled = true; });
                try {
                  await requestJSON("/api/neural/feedback", {
                    method: "POST",
                    body: JSON.stringify({
                      message: feedbackMessage,
                      answer: item.content,
                      rating,
                      role: feedbackRole,
                      context: window.WNProjectContext?.() || "",
                      historyCount: chat.history.length
                    })
                  });
                  item.feedbackSubmitted = true;
                  item.feedbackRating = rating;
                  saveChats();
                  renderHistory();
                } catch (error) {
                  const notice = document.createElement("span");
                  notice.className = "error";
                  notice.textContent = "Nie zapisano oceny: " + error.message;
                  feedback.append(notice);
                  feedback.querySelectorAll("button").forEach(button => { button.disabled = false; });
                }
              });
              feedback.append(rate);
            }
          }
          article.append(feedback);
        }
      }
      output.append(article);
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
    // Jawne polecenie „zapamiętaj” zapisuje notatkę lokalnie przed wysłaniem wiadomości.
    window.WNRememberFromMessage?.(text);
    chat.history.push(userItem); saveChats(); renderHistory(); message.value = "";
    setBusy(true);
    const loading = document.createElement("p"); loading.className = "foot";
    loading.textContent = "AI analizuje wiadomość…"; output.append(loading);
    try {
      // Historia nie zawiera ostatniej wiadomości — wysyłamy ją tylko raz.
      const history = chat.history.slice(0, -1).slice(-12);
      const data = await requestJSON("/api/chat", {
        method: "POST",
        body: JSON.stringify({ role: currentRole, message: text, history, conversationId: chat.conversationId, context: window.WNProjectContext?.() || "", mode: document.querySelector("#brainMode")?.value || "balanced", creativity: Number(document.querySelector("#brainCreativity")?.value || 55) })
      });
      if (typeof data.answer !== "string" || !data.answer.trim()) throw new Error("Serwer nie zwrócił odpowiedzi AI.");
      chat.history.push({ role: "assistant", content: data.answer, feedbackMessage: text, feedbackSubmitted: false });
      if (chatVoiceEnabled) window.WNAvatarSpeak?.(data.answer);
      chat.database = data.database === true;
      saveChats();
      if (!chat.database) {
        const warning = document.createElement("p");
        warning.className = "foot";
        warning.setAttribute("role", "status");
        warning.textContent = "Uwaga: odpowiedź została zachowana lokalnie na tym urządzeniu, ale zapis trwałej historii na serwerze nie został potwierdzony. Sprawdź połączenie z bazą danych, zanim zmienisz urządzenie lub wyczyścisz dane aplikacji.";
        output.append(warning);
      }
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
    const isWorld = role === "world", isDebate = role === "debate", isCollab = role === "collab", isStudio = role === "studio", isAiHub = role === "aihub", isInnovation = role === "innovation", isBusiness = role === "business", isAvatar = role === "avatar", isCenter = role === "center", isAgent = role === "agent";
    document.body.classList.toggle("avatar-expanded", isAvatar);
    chatPanel.hidden = isWorld || isDebate || isCollab || isStudio || isAiHub || isInnovation || isBusiness || isAvatar || isCenter || isAgent; debatePanel.hidden = !isDebate;
    if (collabPanel) collabPanel.hidden = !isCollab;
    const innovationPanel = document.querySelector("#innovationPanel");
    if (innovationPanel) innovationPanel.hidden = !isInnovation;
    if (studioPanel) studioPanel.hidden = !isStudio;
    const aiHubPanel = document.querySelector("#aiHubPanel");
    if (aiHubPanel) aiHubPanel.hidden = !isAiHub;
    if (avatarPanel) avatarPanel.hidden = !isAvatar;
    const businessPanel = document.querySelector("#businessPanel");
    if (businessPanel) businessPanel.hidden = !isBusiness;
    if (centerPanel) centerPanel.hidden = !isCenter;
    if (worldPanel) worldPanel.hidden = !isWorld;
    if (agentPanel) agentPanel.hidden = !isAgent;
    if (title && !isDebate && !isCollab && !isStudio && !isAiHub && !isInnovation && !isBusiness && !isAvatar && !isCenter && !isAgent && !isWorld) title.textContent = role === "brain" ? "Mózg" : "Doradca";
    if (!isDebate && !isCollab && !isStudio && !isAiHub && !isInnovation && !isBusiness && !isAvatar && !isCenter && !isAgent) renderHistory();
  }));
  document.querySelectorAll("[data-world-go]").forEach(button => button.addEventListener("click", () => {
    document.querySelector('[data-tab="' + button.dataset.worldGo + '"]')?.click();
  }));
  document.querySelector("[data-open-agent]")?.addEventListener("click", () => {
    document.querySelector('[data-tab="agent"]')?.click();
  });
  document.querySelector("[data-open-avatar]")?.addEventListener("click", () => {
    document.querySelector('[data-tab="avatar"]')?.click();
  });
  sendButton.addEventListener("click", sendMessage);
  message.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendMessage(); }
  });

  if (collabButton && collabTopic && collabOutput) {
    collabButton.addEventListener("click", async () => {
      if (debating || sending) return;
      const subject = collabTopic.value.trim();
      if (!subject) { collabOutput.textContent = "Wpisz temat rozmowy."; return; }
      debating = true; collabButton.disabled = true; tabs.forEach(tab => { tab.disabled = true; });
      collabOutput.textContent = "Mózg i Doradca analizują temat w bezpłatnym Groq…";
      try {
        const data = await requestJSON("/api/collaborate", { method: "POST", body: JSON.stringify({ topic: subject }) });
        collabOutput.replaceChildren();
        for (const turn of data.turns || []) {
          const article = document.createElement("article"); article.className = "answer";
          const heading = document.createElement("h3"); heading.textContent = turn.speaker;
          const header = document.createElement("div"); header.className = "answer-header";
          header.append(heading, createCopyButton(turn.content));
          const paragraph = document.createElement("p"); paragraph.textContent = turn.content;
          article.append(header, paragraph); collabOutput.append(article);
        }
        const note = document.createElement("p"); note.className = "foot";
        note.textContent = data.note + " Modele: " + data.brainModel + " oraz " + data.advisorModel + ".";
        collabOutput.append(note);
      } catch (error) {
        collabOutput.textContent = "Nie udało się uruchomić rozmowy: " + error.message;
      } finally {
        debating = false; collabButton.disabled = false; tabs.forEach(tab => { tab.disabled = false; });
      }
    });
  }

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
        const stageLabels = {
          opening_position: "Runda 1 · Teza Mózgu",
          independent_rebuttal: "Runda 2 · Kontrargumenty Doradcy",
          brain_rebuttal_response: "Runda 3 · Odpowiedź Mózgu",
          advisor_final_review: "Runda 4 · Końcowa ocena Doradcy",
          evidence_based_synthesis: "Runda 5 · Bezstronne podsumowanie"
        };
        for (const turn of data.turns || []) {
          const article = document.createElement("article"); article.className = "answer debate-turn";
          const heading = document.createElement("h3");
          heading.textContent = stageLabels[turn.stage] || turn.role || "Etap debaty";
          const answerText = turn.content || "Brak odpowiedzi.";
          const header = document.createElement("div"); header.className = "answer-header";
          header.append(heading, createCopyButton(answerText));
          const p = document.createElement("p"); p.textContent = answerText;
          article.append(header, p); debateOutput.append(article);
        }
        if (data.summary) {
          const synthesis = document.createElement("article"); synthesis.className = "answer debate-synthesis";
          const heading = document.createElement("h3"); heading.textContent = "Wynik debaty · Co wiemy, a czego jeszcze nie";
          const header = document.createElement("div"); header.className = "answer-header";
          header.append(heading, createCopyButton(data.summary));
          const p = document.createElement("p"); p.textContent = data.summary;
          synthesis.append(header, p); debateOutput.append(synthesis);
        }
        const note = document.createElement("p"); note.className = "foot"; note.textContent = data.note || "Debata zakończona.";
        debateOutput.append(note);
      } catch (error) { debateOutput.textContent = "Nie udało się przeprowadzić debaty: " + error.message; }
      finally { debating = false; debateButton.disabled = false; tabs.forEach(tab => { tab.disabled = false; }); }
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
      // Do not let a delayed restore overwrite messages typed while the request was in flight.
      const localSnapshot = JSON.stringify(chat.history);
      try {
        const data = await requestJSON("/api/conversations/" + encodeURIComponent(chat.conversationId));
        const localHistoryUnchanged = JSON.stringify(chat.history) === localSnapshot;
        if (localHistoryUnchanged && data.database && Array.isArray(data.history) && data.history.length > chat.history.length) {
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
