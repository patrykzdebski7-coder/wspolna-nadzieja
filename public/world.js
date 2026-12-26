(() => {
"use strict";
const canvas=document.getElementById("worldCanvas"); if(!canvas)return;
const ctx=canvas.getContext("2d"),stage=document.getElementById("worldStage");
const $=id=>document.getElementById(id);
const places=[
{id:"plaza",name:"Plac Początku",x:600,y:380,color:"#f5c96b",desc:"Serce Krainy Nadziei. Tutaj zaczyna się wspólna podróż.",kind:"Centrum"},
{id:"brain",name:"Wieża Mózgu",x:875,y:205,color:"#69d9ff",desc:"Centrum rozumowania, planowania i inteligencji agentów.",kind:"Inteligencja"},
{id:"memory",name:"Biblioteka Pamięci",x:285,y:210,color:"#c6a1ff",desc:"Archiwum wspólnych doświadczeń, wiedzy i historii.",kind:"Pamięć"},
{id:"council",name:"Sala Rady",x:300,y:570,color:"#ff9ebc",desc:"Miejsce debat, współpracy i wspólnych decyzji agentów.",kind:"Agenci"},
{id:"lab",name:"Laboratorium",x:900,y:565,color:"#7de5b0",desc:"Przestrzeń eksperymentów, wynalazków i nowych pomysłów.",kind:"Rozwój"}
];
const saved=(()=>{try{return JSON.parse(localStorage.getItem("wn_open_world_v1")||"{}")}catch{return {}}})();
const state={x:Number(saved.x)||600,y:Number(saved.y)||380,seen:new Set(Array.isArray(saved.seen)?saved.seen:["plaza"]),active:null,keys:new Set(),last:0};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function save(){try{localStorage.setItem("wn_open_world_v1",JSON.stringify({x:state.x,y:state.y,seen:[...state.seen]}));$("worldSaveStatus").textContent="✓ Postęp zapisany na tym urządzeniu."}catch{$("worldSaveStatus").textContent="Nie udało się zapisać postępu."}}
function resize(){const r=stage.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.floor(r.width*d));canvas.height=Math.max(1,Math.floor(Math.max(320,r.width*.62)*d));canvas.style.height=(canvas.height/d)+"px";ctx.setTransform(d,0,0,d,0,0);draw()}
function rounded(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function draw(){
 const w=canvas.width/(Math.min(devicePixelRatio||1,2)),h=canvas.height/(Math.min(devicePixelRatio||1,2));
 ctx.clearRect(0,0,w,h);const sx=w/1200,sy=h/760;ctx.save();ctx.scale(sx,sy);
 const bg=ctx.createLinearGradient(0,0,1200,760);bg.addColorStop(0,"#102d48");bg.addColorStop(.55,"#153d51");bg.addColorStop(1,"#172b4c");ctx.fillStyle=bg;ctx.fillRect(0,0,1200,760);
 for(let i=0;i<95;i++){let x=(i*197+41)%1200,y=(i*113+27)%760;ctx.fillStyle=i%3?"#8edce522":"#f5d58b33";ctx.beginPath();ctx.arc(x,y,(i%3)+1,0,Math.PI*2);ctx.fill()}
 // paths
 ctx.lineCap="round";ctx.lineWidth=44;ctx.strokeStyle="#b4d6c51c";ctx.beginPath();ctx.moveTo(600,380);ctx.bezierCurveTo(470,320,400,270,285,210);ctx.moveTo(600,380);ctx.bezierCurveTo(740,310,790,245,875,205);ctx.moveTo(600,380);ctx.bezierCurveTo(470,450,390,525,300,570);ctx.moveTo(600,380);ctx.bezierCurveTo(750,455,830,510,900,565);ctx.stroke();
 // islands and structures
 for(let i=0;i<18;i++){let x=(i*263+70)%1200,y=(i*157+90)%760;ctx.fillStyle="#39745b55";ctx.beginPath();ctx.ellipse(x,y,55+(i%4)*8,28+(i%3)*7,i*.4,0,Math.PI*2);ctx.fill()}
 places.forEach(p=>{ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle=p.color+"18";ctx.beginPath();ctx.arc(0,0,78,0,Math.PI*2);ctx.fill();ctx.fillStyle="#071a2c99";ctx.beginPath();ctx.ellipse(0,18,57,23,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=22;ctx.beginPath();ctx.arc(0,-8,p.id==="plaza"?24:20,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle="#10253b";ctx.font="bold 22px system-ui";ctx.textAlign="center";ctx.fillText(({plaza:"✦",brain:"⌘",memory:"▤",council:"♧",lab:"⚗"})[p.id],0,0);ctx.fillStyle="#f1f7ff";ctx.font="bold 23px system-ui";ctx.fillText(p.name,0,65);ctx.fillStyle="#b5c9de";ctx.font="16px system-ui";ctx.fillText(state.seen.has(p.id)?"ODKRYTE":"NIEODKRYTE",0,88);ctx.restore()});
 // player
 ctx.save();ctx.translate(state.x,state.y);ctx.fillStyle="#71e6ff33";ctx.beginPath();ctx.arc(0,0,37,0,Math.PI*2);ctx.fill();ctx.fillStyle="#f2d4b0";ctx.beginPath();ctx.arc(0,-12,12,0,Math.PI*2);ctx.fill();ctx.fillStyle="#75d9ff";ctx.beginPath();ctx.roundRect(-11,1,22,28,8);ctx.fill();ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(0,-14,3,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.restore();
}
function nearest(){return places.map(p=>({...p,d:Math.hypot(p.x-state.x,p.y-state.y)})).sort((a,b)=>a.d-b.d)[0]}
function update(){const p=nearest();$("worldLocation").textContent=p.d<85?p.name:"Dzika Dolina";$("worldDiscoveries").textContent=state.seen.size+" / "+places.length+" odkryć";$("worldQuestProgress").style.width=(state.seen.size/3*100)+"%";$("worldQuestCount").textContent=Math.min(state.seen.size,3)+" / 3 miejsc odkrytych";$("worldLevel").textContent="Poziom "+(1+Math.floor(Math.max(0,state.seen.size-1)/2));$("worldInteract").textContent=p.d<90?"Odkryj: "+p.name:"Idź do najbliższego miejsca";$("worldDestinations").innerHTML=places.map(q=>'<button type="button" data-world-go="'+q.id+'" class="'+(state.seen.has(q.id)?"discovered":"")+'"><span>'+q.kind+'</span><b>'+q.name+'</b><small>'+(state.seen.has(q.id)?"Odwiedzone":"Odkryj miejsce")+'</small></button>').join("");}
function interact(){const p=nearest();if(p.d>90){state.x+=(p.x-state.x)/p.d*70;state.y+=(p.y-state.y)/p.d*70;draw();update();toast("Zbliżasz się do: "+p.name);return}state.active=p.id;const fresh=!state.seen.has(p.id);state.seen.add(p.id);save();update();toast((fresh?"Nowe odkrycie: ":"Jesteś w miejscu: ")+p.name+" — "+p.desc);const destination={brain:"brain",memory:"center",council:"debate",lab:"innovation"}[p.id];if(destination){const tab=document.querySelector("[data-tab=\x22"+destination+"\x22]");if(tab)setTimeout(()=>tab.click(),650)}}
let toastTimer;function toast(t){$("worldToast").textContent=t;$("worldToast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("worldToast").classList.remove("show"),4200)}
function move(dx,dy){state.x=clamp(state.x+dx,35,1165);state.y=clamp(state.y+dy,35,725);draw();update();if(nearest().d<48&&!state.seen.has(nearest().id))toast("Miejsce w zasięgu: "+nearest().name+" — użyj przycisku Odkryj.");}
function frame(t){if(t-state.last>24){let dx=0,dy=0;if(state.keys.has("ArrowLeft")||state.keys.has("a"))dx=-5;if(state.keys.has("ArrowRight")||state.keys.has("d"))dx=5;if(state.keys.has("ArrowUp")||state.keys.has("w"))dy=-5;if(state.keys.has("ArrowDown")||state.keys.has("s"))dy=5;if(dx||dy)move(dx,dy);state.last=t}requestAnimationFrame(frame)}
document.addEventListener("keydown",e=>{if(["INPUT","TEXTAREA","SELECT"].includes(document.activeElement?.tagName))return;if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","w","a","s","d"].includes(e.key)){state.keys.add(e.key);e.preventDefault()}if(e.key===" "){interact();e.preventDefault()}});
document.addEventListener("keyup",e=>state.keys.delete(e.key));window.addEventListener("blur",()=>state.keys.clear());
document.querySelectorAll("[data-world-move]").forEach(b=>{const dirs={up:[0,-22],down:[0,22],left:[-22,0],right:[22,0]};b.addEventListener("click",()=>move(...dirs[b.dataset.worldMove]))});
$("worldInteract").addEventListener("click",interact);
$("worldMapToggle").addEventListener("click",()=>{$("worldMinimap").hidden=!$("worldMinimap").hidden});
$("worldMapList").innerHTML=places.map(p=>'<button type="button" data-world-mapgo="'+p.id+'">'+p.name+'</button>').join("");
$("worldMapList").addEventListener("click",e=>{const b=e.target.closest("[data-world-mapgo]");if(!b)return;const p=places.find(x=>x.id===b.dataset.worldMapgo);state.x=p.x;state.y=p.y;state.active=p.id;draw();update();$("worldMinimap").hidden=true;toast("Dotarłeś do: "+p.name)});
$("worldDestinations").addEventListener("click",e=>{const b=e.target.closest("[data-world-go]");if(!b)return;const p=places.find(x=>x.id===b.dataset.worldGo);state.x=p.x;state.y=p.y;draw();update();toast("Przeniesiono do "+p.name+". Użyj przycisku odkrywania, aby poznać to miejsce.")});

// Rozmowa z przewodniczką korzysta z tego samego serwerowego Mózgu i zapisu rozmów co reszta aplikacji.
const npcForm=$("worldNpcForm"),npcInput=$("worldNpcInput"),npcMessages=$("worldNpcMessages"),npcStatus=$("worldNpcStatus"),npcSend=$("worldNpcSend");
let npcConversationId="";try{npcConversationId=localStorage.getItem("wn_world_npc_conversation")||"";if(!npcConversationId){npcConversationId=crypto.randomUUID?crypto.randomUUID():"world-"+Date.now()+"-"+Math.random().toString(36).slice(2);localStorage.setItem("wn_world_npc_conversation",npcConversationId)}}catch{npcConversationId="world-"+Date.now()}
function npcLine(label,value){const row=document.createElement("p");const strong=document.createElement("b");strong.textContent=label+": ";row.append(strong,document.createTextNode(value));npcMessages.append(row);npcMessages.scrollTop=npcMessages.scrollHeight}
npcForm.addEventListener("submit",async e=>{e.preventDefault();const message=npcInput.value.trim();if(!message)return;npcInput.value="";npcSend.disabled=true;npcStatus.className="world-npc-status";npcStatus.textContent="Przewodniczka zastanawia się…";npcLine("Ty",message);try{const place=places.find(p=>p.id===state.active)||nearest();const prompt="Jesteś Przewodniczką Nadziei, mieszkanką interaktywnego świata Wspólna Nadzieja. Rozmawiasz naturalnie po polsku, jesteś pomocna, szczera i nie udajesz funkcji, których nie masz. Aktualne miejsce gracza: "+place.name+". Opis miejsca: "+place.desc+". Odpowiadaj w kontekście świata i wspólnej współpracy człowieka z AI. Wiadomość użytkownika: "+message;const response=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({role:"brain",message:prompt,history:[],conversationId:npcConversationId,mode:"balanced"})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Nie udało się połączyć z Mózgiem AI.");npcLine("Przewodniczka",data.answer||data.reply||data.output||"Nie otrzymałam odpowiedzi.");npcStatus.className="world-npc-status success";npcStatus.textContent=data.database?"Odpowiedź Mózgu · rozmowa zapisana w bazie danych.":"Odpowiedź Mózgu · serwer nie potwierdził zapisu w bazie."; }catch(error){npcStatus.className="world-npc-status error";npcStatus.textContent="Połączenie nieudane: "+error.message;}finally{npcSend.disabled=false;npcInput.focus()}});
window.addEventListener("resize",resize);if("ResizeObserver" in window)new ResizeObserver(()=>{if(stage.clientWidth)resize()}).observe(stage);requestAnimationFrame(()=>{if(stage.clientWidth)resize()});update();requestAnimationFrame(frame);
})();