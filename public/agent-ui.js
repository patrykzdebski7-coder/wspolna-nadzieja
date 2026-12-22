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
  const selfReview = document.querySelector("#agentSelfReview");
  const autoApprove = document.querySelector("#agentAutoApprove");
  const memoryList = document.querySelector("#agentMemory");
  const TOKEN_KEY = "wn_agent_owner_token";
  tokenInput.value = localStorage.getItem(TOKEN_KEY) || "";
  const token = () => tokenInput.value.trim();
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
      const [status,tasks,memory,audit] = await Promise.all([api("/status"),api("/tasks"),api("/memory"),api("/audit")]);
      statusBox.textContent = "Agent aktywny. Baza gotowa. Autozatwierdzanie zadań wewnętrznych: "+(status.autoApproveInternalTasks?"włączone":"wyłączone")+". Przegląd własnych zadań: "+(status.selfReviewEnabled?"włączony":"wyłączony")+". Agent rusza od razu po dodaniu zadania, jeśli serwer działa.";
      selfReview.checked = status.selfReviewEnabled;
      if (autoApprove) autoApprove.checked = status.autoApproveInternalTasks === true;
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
  tab.addEventListener("click",()=> {
    document.querySelectorAll("main > section").forEach(section=>{section.hidden=section!==panel;});
    panel.hidden=false;
    document.querySelectorAll("[data-tab]").forEach(button=>button.classList.toggle("active",button===tab));
    refresh();
  });
  document.querySelector("#saveAgentToken").addEventListener("click",()=>{localStorage.setItem(TOKEN_KEY,token());refresh();});
  document.querySelector("#createAgentTask").addEventListener("click",async()=>{
    try{
      const created = await api("/tasks",{method:"POST",body:JSON.stringify({kind:taskKind.value,title:taskTitle.value,description:taskDescription.value})});
      taskTitle.value="";taskDescription.value="";
      statusBox.textContent=created.message || (created.status==="approved" ? "Zadanie zatwierdzone automatycznie." : "Zadanie czeka na zgodę.");
      await refresh();
    }catch(error){statusBox.textContent=error.message;}
  });
  selfReview.addEventListener("change",async()=>{try{await api("/settings",{method:"POST",body:JSON.stringify({selfReviewEnabled:selfReview.checked})});await refresh();}catch(error){statusBox.textContent=error.message;selfReview.checked=!selfReview.checked;}});
  autoApprove?.addEventListener("change",async()=>{try{await api("/settings",{method:"POST",body:JSON.stringify({selfReviewEnabled:selfReview.checked,autoApproveInternalTasks:autoApprove.checked})});await refresh();}catch(error){statusBox.textContent=error.message;autoApprove.checked=!autoApprove.checked;}});
  document.querySelector("#refreshAgent").addEventListener("click",refresh);
})();
