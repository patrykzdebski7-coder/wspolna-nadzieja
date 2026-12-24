(() => {
  "use strict";
  const MEMORY_KEY = "wn_memory_v1";
  const PROJECT_KEY = "wn_projects_v1";
  const CHAT_KEY = "wspolna_nadzieja_chats_v2";
  const $ = id => document.getElementById(id);
  const read = (key, fallback=[]) => { try { const v=JSON.parse(localStorage.getItem(key)||"null"); return Array.isArray(v)?v:fallback; } catch { return fallback; } };
  const readChats = () => { try { const v=JSON.parse(localStorage.getItem(CHAT_KEY)||"{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { return {}; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  const id = () => globalThis.crypto?.randomUUID?.() || "wn-"+Date.now()+"-"+Math.random().toString(36).slice(2);
  const escape = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let memories = read(MEMORY_KEY), projects = read(PROJECT_KEY);
  const MEMORY_CONTEXT_KEY = "wn_memory_context_enabled_v1";
  function memoryContextEnabled() {
    return localStorage.getItem(MEMORY_CONTEXT_KEY) === "true";
  }
  function setMemoryContextEnabled(enabled) {
    try { localStorage.setItem(MEMORY_CONTEXT_KEY, enabled ? "true" : "false"); } catch {}
    const toggle = $("memoryContextEnabled");
    if (toggle) toggle.checked = Boolean(enabled);
  }
  function saveExplicitMemory(text) {
    const content = String(text || "").trim();
    if (!content || content.length > 3000) return false;
    const existing = memories.find(item => item.content === content);
    if (existing) return true;
    memories.push({ id:id(), title:"Zapamiętane ustalenie", content,
      createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() });
    memories = memories.slice(-50);
    if (!write(MEMORY_KEY, memories)) { memories.pop(); return false; }
    renderMemory(); renderStats();
    return true;
  }
  function renderMemory(){
    const host=$("memoryList");if(!host)return;host.replaceChildren();
    if(!memories.length){host.textContent="Pamięć jest jeszcze pusta. Zapisz pierwszą ważną notatkę.";return;}
    memories.slice().reverse().forEach(item=>{
      const card=document.createElement("article");card.className="memory-item";
      const h=document.createElement("h4");h.textContent=item.title;
      const p=document.createElement("p");p.textContent=item.content;
      const meta=document.createElement("small");meta.textContent="Zapisano: "+new Date(item.updatedAt).toLocaleString("pl-PL");
      const del=document.createElement("button");del.type="button";del.textContent="Usuń";del.addEventListener("click",()=>{memories=memories.filter(x=>x.id!==item.id);write(MEMORY_KEY,memories);renderMemory();renderStats();});
      card.append(h,p,meta,del);host.append(card);
    });
  }
  function renderProjects(){
    const host=$("projectList");if(!host)return;host.replaceChildren();
    if(!projects.length){host.textContent="Nie ma jeszcze zapisanych projektów.";return;}
    projects.slice().reverse().forEach(item=>{
      const card=document.createElement("article");card.className="project-item";
      const h=document.createElement("h4");h.textContent=item.name;
      const goal=document.createElement("p");goal.textContent="Cel: "+item.goal;
      const next=document.createElement("p");next.textContent="Następny krok: "+(item.next||"Nie określono");
      const select=document.createElement("select");select.setAttribute("aria-label","Status projektu");
      [["active","W toku"],["paused","Wstrzymany"],["done","Zakończony"]].forEach(([v,t])=>{const o=document.createElement("option");o.value=v;o.textContent=t;select.append(o);});
      select.value=item.status||"active";select.addEventListener("change",()=>{item.status=select.value;item.updatedAt=new Date().toISOString();write(PROJECT_KEY,projects);renderStats();});
      const del=document.createElement("button");del.type="button";del.textContent="Usuń projekt";del.addEventListener("click",()=>{projects=projects.filter(x=>x.id!==item.id);write(PROJECT_KEY,projects);renderProjects();renderStats();});
      card.append(h,goal,next,select,del);host.append(card);
    });
  }
  function renderStats(){
    const host=$("evolutionStats");if(!host)return;
    const chats=readChats();let messages=0;
    Object.values(chats).forEach(chat=>{if(Array.isArray(chat?.history))messages+=chat.history.length;});
    const active=projects.filter(p=>(p.status||"active")==="active").length;
    const stats=[["Notatki pamięci",memories.length],["Aktywne projekty",active],["Wiadomości w historii",messages],["Wszystkie projekty",projects.length],["Zakończone projekty",projects.filter(p=>p.status==="done").length],["Zapis lokalny","Na tym urządzeniu"]];
    host.replaceChildren();stats.forEach(([label,value])=>{const el=document.createElement("div");el.className="evolution-stat";const strong=document.createElement("strong");strong.textContent=value;const span=document.createElement("span");span.textContent=label;el.append(strong,span);host.append(el);});
  }
  $("memoryContextEnabled")?.addEventListener("change", event => {
    setMemoryContextEnabled(event.target.checked);
  });
  // Automatyczny zapis następuje wyłącznie po wyraźnym poleceniu użytkownika.
  window.WNRememberFromMessage = text => {
    const match = String(text || "").match(/^\s*(?:miko[,!:. ]*)?(?:tak[,!:. ]*)?(?:zapamiętaj|zapamietaj|zapisz do pamięci|zapisz do pamieci)\s*[:,-]?\s*([\s\S]{3,3000})$/i);
    if (!match) return false;
    const saved = saveExplicitMemory(match[1].trim());
    if (saved) setMemoryContextEnabled(true);
    return saved;
  };
  if ($("memoryContextEnabled")) $("memoryContextEnabled").checked = memoryContextEnabled();
  $("saveMemory")?.addEventListener("click",()=>{
    const title=$("memoryTitle").value.trim(),content=$("memoryContent").value.trim();
    if(!title||!content){$("memoryList").textContent="Uzupełnij tytuł i treść notatki.";return;}
    memories.push({id:id(),title:title.slice(0,100),content:content.slice(0,3000),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});
    memories=memories.slice(-50);
    if(!write(MEMORY_KEY,memories)){$("memoryList").textContent="Brak miejsca w pamięci przeglądarki. Usuń część notatek.";return;}
    $("memoryTitle").value="";$("memoryContent").value="";renderMemory();renderStats();
  });
  $("saveProject")?.addEventListener("click",()=>{
    const name=$("projectName").value.trim(),goal=$("projectGoal").value.trim(),next=$("projectNext").value.trim();
    if(!name||!goal){$("projectList").textContent="Podaj nazwę projektu i jego cel.";return;}
    projects.push({id:id(),name:name.slice(0,100),goal:goal.slice(0,1200),next:next.slice(0,300),status:"active",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});
    projects=projects.slice(-30);
    if(!write(PROJECT_KEY,projects)){$("projectList").textContent="Nie udało się zapisać projektu. Sprawdź wolne miejsce.";return;}
    $("projectName").value="";$("projectGoal").value="";$("projectNext").value="";renderProjects();renderStats();
  });
  $("refreshEvolution")?.addEventListener("click",renderStats);
  window.WNProjectContext=()=>{
    if(!$("memoryContextEnabled")?.checked)return "";
    const noteText=memories.slice(-15).map(x=>x.title+": "+x.content).join("\n");
    const projectText=projects.filter(x=>x.status!=="done").slice(-10).map(x=>x.name+" — cel: "+x.goal+"; następny krok: "+x.next+"; status: "+x.status).join("\n");
    return ("PAMIĘĆ UŻYTKOWNIKA:\n"+noteText+"\nAKTYWNE PROJEKTY:\n"+projectText).slice(0,6000);
  };
  renderMemory();renderProjects();renderStats();
  window.addEventListener("wn:chat-updated",renderStats);
})();