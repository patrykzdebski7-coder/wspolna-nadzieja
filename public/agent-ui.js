(() => {
  "use strict";
  const tab = document.querySelector('[data-tab="agent"]');
  const panel = document.querySelector("#agentPanel");
  if (!tab || !panel) return;
  const tokenInput = document.querySelector("#agentToken");
  const taskTitle = document.querySelector("#agentTaskTitle");
  const taskKind = document.querySelector("#agentTaskKind");
  const taskDescription = document.querySelector("#agentTaskDescription");
  const taskList = document.querySelector("#agentTaskList");
  const statusBox = document.querySelector("#agentStatus");
  const repairProblem = document.querySelector("#repairProblem");
  const repairStatus = document.querySelector("#repairStatus");
  const repairProposalList = document.querySelector("#repairProposalList");
  const proposeRepairButton = document.querySelector("#proposeRepair");
  const selfReview = document.querySelector("#agentSelfReview");
  const autonomousAnalysis = document.querySelector("#agentAutonomousAnalysis");
  const memoryList = document.querySelector("#agentMemory");
  const knowledgeList = document.querySelector("#agentKnowledgeList");
  const knowledgeStatus = document.querySelector("#agentKnowledgeStatus");
  const knowledgeFilter = document.querySelector("#agentKnowledgeFilter");
  let ownerToken = "";
  function setOwnerControlsEnabled(enabled) {
    [selfReview, autonomousAnalysis].filter(Boolean).forEach(control => { control.disabled = !enabled; });
  }
  setOwnerControlsEnabled(false);
  // Klucz właściciela istnieje wyłącznie w pamięci tej karty i nie jest utrwalany.
  const token = () => ownerToken;
  async function api(path, options={}) {
    const response = await fetch("/api/agent"+path, {
      ...options,
      headers: { "Content-Type":"application/json", "X-Owner-Token":token(), ...(options.headers||{}) }
    });
    const data = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(data.error || "Błąd HTTP "+response.status);
    return data;
  }
  async function refreshKnowledge() {
    if (!knowledgeList) return;
    if (!ownerToken) {
      knowledgeStatus.textContent = "Połącz panel właściciela, aby zobaczyć rejestr.";
      knowledgeList.replaceChildren();
      return;
    }
    knowledgeStatus.textContent = "Pobieram twierdzenia i źródła…";
    try {
      const filter = knowledgeFilter?.value || "";
      const data = await api("/knowledge" + (filter ? "?status=" + encodeURIComponent(filter) : ""));
      knowledgeList.replaceChildren();
      const names = { unverified: "Niezweryfikowane", supported: "Poparte źródłem", disputed: "Kwestionowane", rejected: "Odrzucone" };
      for (const claim of data.claims || []) {
        const card = document.createElement("article");
        card.className = "answer";
        const heading = document.createElement("h3");
        heading.textContent = (claim.category || "Ogólne") + " — " + (names[claim.status] || claim.status);
        const body = document.createElement("p");
        body.textContent = claim.claim;
        card.append(heading, body);

        const meta = document.createElement("p");
        meta.className = "foot";
        meta.textContent = "ID: " + claim.id + " · Źródła: " + (claim.sources?.length || 0)
          + (claim.confidenceEstimate === null || claim.confidenceEstimate === undefined
            ? ""
            : " · Subiektywna ocena pewności: " + Math.round(claim.confidenceEstimate * 100) + "%");
        card.append(meta);

        const sources = document.createElement("ul");
        for (const source of claim.sources || []) {
          const item = document.createElement("li");
          const link = document.createElement("a");
          link.href = source.url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = source.title || source.url;
          item.append(link);
          sources.append(item);
        }
        if (!(claim.sources || []).length) {
          const item = document.createElement("li");
          item.textContent = "Brak zapisanych źródeł.";
          sources.append(item);
        }
        card.append(sources);

        const controls = document.createElement("div");
        const statusLabel = document.createElement("label");
        statusLabel.textContent = "Nowy status";
        const statusSelect = document.createElement("select");
        for (const value of ["unverified", "supported", "disputed", "rejected"]) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = names[value];
          option.selected = value === claim.status;
          if (value === "supported" && !(claim.sources || []).length) option.disabled = true;
          statusSelect.append(option);
        }
        statusLabel.append(statusSelect);
        const reason = document.createElement("textarea");
        reason.rows = 2;
        reason.maxLength = 1000;
        reason.placeholder = "Uzasadnij zmianę statusu (min. 5 znaków)…";
        const save = document.createElement("button");
        save.type = "button";
        save.textContent = "Zapisz ocenę";
        save.addEventListener("click", async () => {
          if (reason.value.trim().length < 5) {
            knowledgeStatus.textContent = "Dodaj uzasadnienie (co najmniej 5 znaków).";
            return;
          }
          save.disabled = true;
          try {
            await api("/knowledge/" + encodeURIComponent(claim.id) + "/status", {
              method: "PATCH",
              body: JSON.stringify({ status: statusSelect.value, reason: reason.value.trim() })
            });
            knowledgeStatus.textContent = "Zapisano ocenę twierdzenia #" + claim.id + ".";
            await refreshKnowledge();
          } catch (error) {
            knowledgeStatus.textContent = error.message;
            save.disabled = false;
          }
        });

        const historyButton = document.createElement("button");
        historyButton.type = "button";
        historyButton.textContent = "Pokaż historię ocen";
        const history = document.createElement("div");
        historyButton.addEventListener("click", async () => {
          historyButton.disabled = true;
          try {
            const result = await api("/knowledge/" + encodeURIComponent(claim.id) + "/history");
            history.replaceChildren();
            for (const event of result.events || []) {
              const line = document.createElement("p");
              line.className = "foot";
              line.textContent = new Date(event.createdAt).toLocaleString("pl-PL")
                + " · " + (names[event.previousStatus] || "Nowe")
                + " → " + (names[event.newStatus] || event.newStatus)
                + " · " + event.reason;
              history.append(line);
            }
            if (!result.events?.length) history.textContent = "Brak historii.";
          } catch (error) {
            history.textContent = error.message;
          } finally {
            historyButton.disabled = false;
          }
        });
        controls.append(statusLabel, reason, save, historyButton, history);
        card.append(controls);
        knowledgeList.append(card);
      }
      knowledgeStatus.textContent = "Wpisów: " + (data.claims || []).length + ". Status „poparte źródłem” nie oznacza niezależnej weryfikacji.";
    } catch (error) {
      knowledgeStatus.textContent = error.message;
      knowledgeList.replaceChildren();
    }
  }

  async function refresh() {
    try {
      const [status,tasks,memory,audit] = await Promise.all([api("/status"),api("/tasks"),api("/memory"),api("/audit")]);
      // Ustawienia właściciela nie mogą zależeć od wolnego lub chwilowo niedostępnego
      // endpointu tożsamości, który może dodatkowo wywoływać model językowy.
      setOwnerControlsEnabled(true);
      window.dispatchEvent(new CustomEvent("wn:world-authenticated", { detail: { token: ownerToken } }));
      statusBox.textContent = "Agent aktywny. Każde zadanie wymaga Twojej zgody przed rozpoczęciem. Przegląd własnych zadań: "+(status.selfReviewEnabled?"włączony":"wyłączony")+". Agent pracuje tylko, gdy serwer jest uruchomiony.";
      selfReview.checked = status.selfReviewEnabled;
      if (autonomousAnalysis) autonomousAnalysis.checked = status.autonomousAnalysisEnabled === true;
      statusBox.textContent += " Autonomiczne analizy Rady: " + (status.autonomousAnalysisEnabled ? "włączone (maks. 1/24 h)" : "wyłączone") + ".";
      try {
        const identity = await api("/identity");
        if (identity.identity) statusBox.textContent += " Imię Mózgu: " + identity.identity.name + " — " + identity.identity.meaning;
      } catch (identityError) {
        statusBox.textContent += " Tożsamość Mózgu chwilowo niedostępna: " + identityError.message;
      }
      await refreshRepairProposals();
      taskList.replaceChildren();
      for (const task of tasks.tasks) {
        const card=document.createElement("article");card.className="answer";
        const heading=document.createElement("h3");heading.textContent=task.title+" — "+task.status;
        const body=document.createElement("p");body.textContent=task.description;
        card.append(heading,body);
        if(task.result){const result=document.createElement("pre");result.className="business-output";result.textContent=task.result;card.append(result);}
        if(task.error){const err=document.createElement("p");err.className="error";err.textContent=task.error;card.append(err);}
        if(task.status==="pending_approval"){
          const approve=document.createElement("button");approve.type="button";approve.textContent="Zatwierdź wykonanie analizy";
          approve.addEventListener("click",async()=>{approve.disabled=true;try{await api("/tasks/"+encodeURIComponent(task.id)+"/approve",{method:"POST"});await refresh();}catch(e){statusBox.textContent=e.message;approve.disabled=false;}});
          const reject=document.createElement("button");reject.type="button";reject.textContent="Odrzuć";reject.addEventListener("click",async()=>{reject.disabled=true;try{await api("/tasks/"+encodeURIComponent(task.id)+"/reject",{method:"POST"});await refresh();}catch(e){statusBox.textContent=e.message;reject.disabled=false;}});
          card.append(approve,reject);
        }
        taskList.append(card);
      }
      const auditList=document.querySelector("#agentAudit");
      auditList.replaceChildren();
      for(const event of audit.events){const line=document.createElement("p");line.textContent=new Date(event.created_at).toLocaleString()+" — "+event.event+(event.task_id?" — "+event.task_id:"");auditList.append(line);}
      memoryList.replaceChildren();
      const memoryStatuses = {
        pending_review: "Oczekuje na Twoją ocenę",
        unverified: "Niezweryfikowana",
        verified: "Zatwierdzona — może wejść do pamięci Mózgu",
        rejected: "Odrzucona — nie trafia do pamięci Mózgu"
      };
      for(const item of memory.memories){
        const row=document.createElement("div");row.className="answer";
        let structured=null;
        try{const parsed=JSON.parse(String(item.content||""));if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))structured=parsed;}catch{}
        const readableContent=structured?(structured.learned||structured.summary||structured.title||structured.query||item.content):item.content;
        const p=document.createElement("p");p.textContent="["+item.category+"] "+String(readableContent||"");row.append(p);
        if(structured?.agent||structured?.topic){
          const details=document.createElement("p");details.className="foot";
          details.textContent=[structured.agent?"Rola: "+String(structured.agent):"",structured.topic?"Temat: "+String(structured.topic):""].filter(Boolean).join(" · ");
          row.append(details);
        }
        const state=document.createElement("p");state.className="foot";
        state.textContent="Status: "+(memoryStatuses[item.verification_status]||item.verification_status||"Nieznany");
        row.append(state);
        const provenance=document.createElement("p");provenance.className="foot";
        const createdAt=item.created_at ? new Date(item.created_at).toLocaleString("pl-PL") : "data nieznana";
        provenance.textContent="Pochodzenie: "+(item.source_task_id ? "źródło "+item.source_task_id : "brak identyfikatora źródła")+" · Zapisano: "+createdAt;
        row.append(provenance);
        if(item.verification_status==="pending_review"||item.verification_status==="unverified"){
          const verify=document.createElement("button");verify.type="button";verify.textContent="Zatwierdź do pamięci Mózgu";
          verify.addEventListener("click",async()=>{
            verify.disabled=true;
            try{await api("/memory/"+encodeURIComponent(item.id)+"/verification",{method:"POST",body:JSON.stringify({status:"verified"})});statusBox.textContent="Notatka #"+item.id+" została zatwierdzona.";await refresh();}
            catch(error){statusBox.textContent=error.message;verify.disabled=false;}
          });
          const reject=document.createElement("button");reject.type="button";reject.textContent="Odrzuć wniosek";
          reject.addEventListener("click",async()=>{
            reject.disabled=true;
            try{await api("/memory/"+encodeURIComponent(item.id)+"/verification",{method:"POST",body:JSON.stringify({status:"rejected"})});statusBox.textContent="Notatka #"+item.id+" została odrzucona.";await refresh();}
            catch(error){statusBox.textContent=error.message;reject.disabled=false;}
          });
          row.append(verify,reject);
        }
        const del=document.createElement("button");del.type="button";del.textContent="Usuń notatkę";del.addEventListener("click",async()=>{if(!confirm("Usunąć tę notatkę pamięci?"))return;await api("/memory/"+item.id,{method:"DELETE"});await refresh();});
        row.append(del);memoryList.append(row);
      }
      await refreshKnowledge();
    } catch(error) {
      setOwnerControlsEnabled(false);
      statusBox.textContent = ownerToken
        ? "Nie udało się połączyć z panelem właściciela: " + error.message + ". Sprawdź klucz i spróbuj ponownie."
        : "Połącz panel kluczem właściciela, aby odczytać status i zmieniać ustawienia.";
    }
  }
  async function refreshRepairProposals() {
    if (!repairProposalList) return;
    try {
      const data = await api("/repair/proposals");
      repairProposalList.replaceChildren();
      if (!data.writable) repairStatus.textContent = "Propozycje można analizować, ale tworzenie PR wymaga GITHUB_TOKEN z uprawnieniami Contents i Pull requests po stronie serwera.";
      for (const proposal of data.proposals || []) {
        const card = document.createElement("article"); card.className = "answer";
        const title = document.createElement("h3"); title.textContent = proposal.title + " — " + proposal.status;
        const summary = document.createElement("p"); summary.textContent = proposal.summary;
        const review = document.createElement("p"); review.textContent = "Recenzja Doradcy: " + proposal.review;
        card.append(title, summary, review);
        for (const patch of proposal.patches || []) {
          const details = document.createElement("details");
          const caption = document.createElement("summary"); caption.textContent = "Podgląd zmiany: " + patch.path;
          const before = document.createElement("pre"); before.className = "business-output"; before.textContent = "PRZED:\n" + patch.oldText;
          const after = document.createElement("pre"); after.className = "business-output"; after.textContent = "PO:\n" + patch.newText;
          details.append(caption, before, after); card.append(details);
        }
        if (proposal.error) { const error = document.createElement("p"); error.className = "error"; error.textContent = proposal.error; card.append(error); }
        if (proposal.pull_request_url) { const link = document.createElement("a"); link.href = proposal.pull_request_url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = "Otwórz Pull Request"; card.append(link); }
        if (proposal.status === "pending_approval") {
          const publish = document.createElement("button"); publish.type = "button"; publish.textContent = "Zatwierdź i utwórz PR";
          publish.addEventListener("click", async () => {
            publish.disabled = true; repairStatus.textContent = "Tworzę gałąź i Pull Request…";
            try { const result = await api("/repair/" + encodeURIComponent(proposal.id) + "/publish", { method: "POST" }); repairStatus.textContent = result.message || "Utworzono PR."; await refreshRepairProposals(); }
            catch (error) { repairStatus.textContent = error.message; publish.disabled = false; }
          });
          const reject = document.createElement("button"); reject.type = "button"; reject.textContent = "Odrzuć poprawkę";
          reject.addEventListener("click", async () => { reject.disabled = true; try { await api("/repair/" + encodeURIComponent(proposal.id) + "/reject", { method: "POST" }); await refreshRepairProposals(); } catch (error) { repairStatus.textContent = error.message; reject.disabled = false; } });
          card.append(publish, reject);
        }
        repairProposalList.append(card);
      }
    } catch (error) { repairStatus.textContent = error.message; }
  }
  proposeRepairButton?.addEventListener("click", async () => {
    const problem = repairProblem.value.trim();
    if (problem.length < 12) { repairStatus.textContent = "Opisz problem dokładniej."; return; }
    proposeRepairButton.disabled = true; repairStatus.textContent = "Mózg analizuje kod, Doradca sprawdza poprawkę…";
    try {
      const result = await api("/repair/propose", { method: "POST", body: JSON.stringify({ problem }) });
      repairProblem.value = "";
      repairStatus.textContent = result.message || "Przygotowano propozycję.";
      await refreshRepairProposals();
    } catch (error) { repairStatus.textContent = error.message; }
    finally { proposeRepairButton.disabled = false; }
  });
  // Nawigacją zarządza główny kontroler public/app.js; moduł Agenta tylko odświeża dane.
  tab.addEventListener("click", refresh);
  document.querySelector("#saveAgentToken").addEventListener("click",()=>{ownerToken=tokenInput.value.trim();tokenInput.value="";if(!ownerToken){statusBox.textContent="Wpisz klucz właściciela.";return;}statusBox.textContent="Sprawdzam bezpieczne połączenie…";refresh();});
  document.querySelector("#createAgentTask").addEventListener("click",async()=>{
    try{
      const created = await api("/tasks",{method:"POST",body:JSON.stringify({kind:taskKind.value,title:taskTitle.value,description:taskDescription.value})});
      taskTitle.value="";taskDescription.value="";
      statusBox.textContent=created.message || (created.status==="approved" ? "Zadanie zatwierdzone." : "Zadanie czeka na Twoją zgodę.");
      await refresh();
    }catch(error){statusBox.textContent=error.message;}
  });
  async function saveAgentSettings() {
    try {
      await api("/settings",{method:"POST",body:JSON.stringify({selfReviewEnabled:selfReview.checked,autonomousAnalysisEnabled:autonomousAnalysis?.checked === true,autoApproveInternalTasks:false})});
      await refresh();
    } catch(error) {
      statusBox.textContent=error.message;
      refresh();
    }
  }
  selfReview.addEventListener("change",saveAgentSettings);
  autonomousAnalysis?.addEventListener("change",saveAgentSettings);
  document.querySelector("#refreshAgent").addEventListener("click",refresh);
  document.querySelector("#refreshAgentKnowledge")?.addEventListener("click",refreshKnowledge);
  knowledgeFilter?.addEventListener("change",refreshKnowledge);

  const councilTopic = document.querySelector("#councilTopic");
  const councilContext = document.querySelector("#councilContext");
  const councilDeepDialogue = document.querySelector("#councilDeepDialogue");
  const councilButton = document.querySelector("#runCognitiveCouncil");
  const councilOutput = document.querySelector("#councilOutput");
  if (councilButton && councilTopic && councilOutput) {
    councilButton.addEventListener("click", async () => {
      const topic = councilTopic.value.trim();
      if (!topic) { councilOutput.textContent = "Wpisz temat do analizy."; return; }
      councilButton.disabled = true;
      councilOutput.textContent = councilDeepDialogue?.checked ? "Uruchamiam rozszerzoną debatę 4 agentów (13 wywołań modelu)…" : "Mózg analizuje problem, Doradca szuka kontrargumentów, a Inżynier sprawdza wykonalność (9 wywołań modelu)…";
      try {
        const result = await api("/council", {
          method: "POST",
          body: JSON.stringify({ topic, context: councilContext?.value || "", deepDialogue: councilDeepDialogue?.checked === true })
        });
        councilOutput.replaceChildren();
        for (const turn of result.turns || []) {
          const card = document.createElement("article");
          card.className = "answer";
          const heading = document.createElement("h3");
          const names = { brain: "Mózg", advisor: "Doradca", engineer: "Inżynier", skeptic: "Sceptyk" };
          heading.textContent = (names[turn.role] || turn.role) + " — " + turn.stage;
          const body = document.createElement("p");
          body.textContent = turn.content;
          card.append(heading, body);
          councilOutput.append(card);
        }
        const note = document.createElement("p");
        note.className = "foot";
        note.textContent = result.execution + " Role mają osobne instrukcje, ale obecnie korzystają z tego samego skonfigurowanego modelu bazowego.";
        councilOutput.append(note);
      } catch (error) {
        councilOutput.textContent = "Nie udało się uruchomić Rady Agentów: " + error.message;
      } finally {
        councilButton.disabled = false;
      }
    });
  }
})();
