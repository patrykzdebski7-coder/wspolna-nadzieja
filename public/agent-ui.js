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
  let ownerToken = "";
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
  async function refresh() {
    try {
      const [status,tasks,memory,audit,identity] = await Promise.all([api("/status"),api("/tasks"),api("/memory"),api("/audit"),api("/identity")]);
      statusBox.textContent = "Agent aktywny. Każde zadanie wymaga Twojej zgody przed rozpoczęciem. Przegląd własnych zadań: "+(status.selfReviewEnabled?"włączony":"wyłączony")+". Agent pracuje tylko, gdy serwer jest uruchomiony.";
      selfReview.checked = status.selfReviewEnabled;
      if (autonomousAnalysis) autonomousAnalysis.checked = status.autonomousAnalysisEnabled === true;
      statusBox.textContent += " Autonomiczne analizy Rady: " + (status.autonomousAnalysisEnabled ? "włączone (maks. 1/24 h)" : "wyłączone") + ".";
      if (identity.identity) statusBox.textContent += " Imię Mózgu: " + identity.identity.name + " — " + identity.identity.meaning;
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
      for(const item of memory.memories){
        const row=document.createElement("div");row.className="answer";
        const p=document.createElement("p");p.textContent="["+item.category+"] "+item.content;row.append(p);
        const del=document.createElement("button");del.type="button";del.textContent="Usuń notatkę";del.addEventListener("click",async()=>{if(!confirm("Usunąć tę notatkę pamięci?"))return;await api("/memory/"+item.id,{method:"DELETE"});await refresh();});
        row.append(del);memoryList.append(row);
      }
    } catch(error) { statusBox.textContent=error.message; }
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
  document.querySelector("#saveAgentToken").addEventListener("click",()=>{ownerToken=tokenInput.value.trim();tokenInput.value="";if(!ownerToken){statusBox.textContent="Wpisz klucz właściciela.";return;}refresh();});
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

  const councilTopic = document.querySelector("#councilTopic");
  const councilContext = document.querySelector("#councilContext");
  const councilButton = document.querySelector("#runCognitiveCouncil");
  const councilOutput = document.querySelector("#councilOutput");
  if (councilButton && councilTopic && councilOutput) {
    councilButton.addEventListener("click", async () => {
      const topic = councilTopic.value.trim();
      if (!topic) { councilOutput.textContent = "Wpisz temat do analizy."; return; }
      councilButton.disabled = true;
      councilOutput.textContent = "Mózg analizuje problem, Doradca szuka kontrargumentów, a Inżynier sprawdza wykonalność…";
      try {
        const result = await api("/council", {
          method: "POST",
          body: JSON.stringify({ topic, context: councilContext?.value || "" })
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
