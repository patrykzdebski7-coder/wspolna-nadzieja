import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import net from "node:net";
import { readFileSync, existsSync } from "node:fs";
let child, baseUrl;
async function freePort(){const s=net.createServer();await new Promise((r,j)=>s.once("error",j).listen(0,"127.0.0.1",r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
before(async()=>{const port=await freePort();baseUrl=`http://127.0.0.1:${port}`;child=spawn(process.execPath,["server.js"],{cwd:process.cwd(),env:{...process.env,PORT:String(port),GROQ_API_KEY:"test-key-not-real",GROQ_MODEL:"llama-3.3-70b-versatile",DATABASE_URL:""},stdio:["ignore","pipe","pipe"]});let logs="";child.stdout.on("data",x=>logs+=x);child.stderr.on("data",x=>logs+=x);const until=Date.now()+12000;while(Date.now()<until){if(child.exitCode!==null)throw Error("Serwer nie wystartował: "+logs);try{const r=await fetch(baseUrl+"/health");if(r.ok)return;}catch{}await new Promise(r=>setTimeout(r,150));}child.kill("SIGTERM");throw Error("Timeout startu serwera: "+logs);});
after(async()=>{if(child&&child.exitCode===null){child.kill("SIGTERM");await new Promise(r=>{const t=setTimeout(r,3000);child.once("exit",()=>{clearTimeout(t);r();});});}});
test("składnia backendu i wszystkich skryptów frontendowych",()=>{for(const f of ["server.js","public/app.js","public/entrepreneur.js","public/sw.js","public/memory-projects.js","public/ai-hub.js","public/agent-ui.js","public/avatar-voice.js","public/pwa.js","public/intro.js","public/innovation.js"]){const x=spawnSync(process.execPath,["--check",f],{encoding:"utf8"});assert.equal(x.status,0,f+": "+x.stderr);}});
test("health używa nowego modelu i nie ujawnia klucza",async()=>{const r=await fetch(baseUrl+"/api/status");assert.equal(r.status,200);const d=await r.json();assert.equal(d.status,"online");assert.equal(d.model,"openai/gpt-oss-120b");assert.equal(d.apiKeyConfigured,true);assert.equal(d.databaseConfigured,false);assert.equal(JSON.stringify(d).includes("test-key-not-real"),false);});
test("HTML i wymagane zasoby są dostępne",async()=>{const r=await fetch(baseUrl+"/");assert.equal(r.status,200);const h=await r.text();for(const a of ["/app.js","/entrepreneur.js","/styles.css","/manifest.webmanifest","/memory-projects.js","/innovation.js"]){assert.ok(h.includes(a));assert.equal((await fetch(baseUrl+a)).status,200,a);}});
test("brak bazy jest jawnie raportowany",async()=>{const r=await fetch(baseUrl+"/api/conversations/test-id");assert.equal(r.status,200);assert.deepEqual(await r.json(),{history:[],database:false});});
test("walidacja endpointów nie wywołuje płatnego modelu",async()=>{for(const [p,b] of [["/api/chat",{}],["/api/debate",{}],["/api/entrepreneur",{}],["/api/learn",{}],["/api/football-analysis",{}],["/api/innovation",{}],["/api/collaborate",{}]]){const r=await fetch(baseUrl+p,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)});assert.equal(r.status,400,p);}});
test("nieznane API zwraca JSON 404",async()=>{const r=await fetch(baseUrl+"/api/not-real");assert.equal(r.status,404);assert.ok(r.headers.get("content-type").includes("application/json"));});
test("nagłówki bezpieczeństwa i brak cache API",async()=>{const r=await fetch(baseUrl+"/api/status");assert.equal(r.headers.get("cache-control"),"no-store");assert.equal(r.headers.get("x-content-type-options"),"nosniff");assert.equal(r.headers.get("x-frame-options"),"DENY");assert.equal(r.headers.get("referrer-policy"),"strict-origin-when-cross-origin");
  assert.equal(r.headers.get("permissions-policy"),"camera=(), microphone=(self), geolocation=()");});

test("wszystkie przyciski i panele interfejsu mają podpięte moduły",()=>{
  const html=readFileSync("public/index.html","utf8");
  const files={
    "public/app.js":readFileSync("public/app.js","utf8"),
    "public/intro.js":readFileSync("public/intro.js","utf8"),
    "public/pwa.js":readFileSync("public/pwa.js","utf8"),
    "public/memory-projects.js":readFileSync("public/memory-projects.js","utf8"),
    "public/ai-hub.js":readFileSync("public/ai-hub.js","utf8"),
    "public/entrepreneur.js":readFileSync("public/entrepreneur.js","utf8"),
    "public/agent-ui.js":readFileSync("public/agent-ui.js","utf8"),
    "public/avatar-voice.js":readFileSync("public/avatar-voice.js","utf8"),
    "public/innovation.js":readFileSync("public/innovation.js","utf8")
  };
  const assets=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]).filter(x=>x.startsWith("/") && x!=="/");
  for(const asset of assets) assert.ok(existsSync("public"+asset), "Brak zasobu: "+asset);
  const owners={
    launchEnter:"public/intro.js",launchSound:"public/intro.js",installApp:"public/pwa.js",
    send:"public/app.js",startDebate:"public/app.js",startCollab:"public/app.js",
    buildImagePrompt:"public/ai-hub.js",buildVideoPrompt:"public/ai-hub.js",copyAiPrompt:"public/ai-hub.js",
    filterOriginal:"public/ai-hub.js",filterBright:"public/ai-hub.js",filterContrast:"public/ai-hub.js",filterMono:"public/ai-hub.js",filterWarm:"public/ai-hub.js",
    eraser:"public/app.js",clearCanvas:"public/app.js",saveImage:"public/app.js",addFrame:"public/app.js",playFrames:"public/app.js",recordVideo:"public/app.js",makeStoryboard:"public/app.js",
    runBusiness:"public/entrepreneur.js",downloadBusinessReport:"public/entrepreneur.js",copyBusinessReport:"public/entrepreneur.js",openFreeSearch:"public/entrepreneur.js",analyzeFreeItems:"public/entrepreneur.js",downloadFreeReport:"public/entrepreneur.js",copyFreeReport:"public/entrepreneur.js",draftClientMessage:"public/entrepreneur.js",copyClientDraft:"public/entrepreneur.js",analyzeFootball:"public/entrepreneur.js",
    saveMemory:"public/memory-projects.js",saveProject:"public/memory-projects.js",refreshEvolution:"public/memory-projects.js",
    saveAgentToken:"public/agent-ui.js",createAgentTask:"public/agent-ui.js",refreshAgent:"public/agent-ui.js",
    startInnovation:"public/innovation.js",
    avatarMic:"public/avatar-voice.js",avatarStop:"public/avatar-voice.js",ambientToggle:"public/avatar-voice.js",avatarSend:"public/avatar-voice.js",avatarCorrect:"public/avatar-voice.js",startLanguageLesson:"public/avatar-voice.js",saveLanguageLesson:"public/avatar-voice.js"
  };
  const buttonIds=[...html.matchAll(/<button[^>]*id="([^"]+)"/gi)].map(m=>m[1]);
  for(const id of buttonIds){const path=owners[id];assert.ok(path,"Brak przypisanego modułu dla przycisku "+id);assert.ok(files[path].includes(id),"Moduł nie odwołuje się do przycisku "+id);}
  const tabs=[...html.matchAll(/data-tab=["']([^"']+)["']/g)].map(m=>m[1]);
  for(const tab of tabs) assert.ok(files["public/app.js"].includes("data-tab"),"Brak obsługi nawigacji "+tab);
  for(const panel of ["chatPanel","debatePanel","collabPanel","studioPanel","aiHubPanel","businessPanel","centerPanel","agentPanel","avatarPanel","innovationPanel"]) assert.ok(html.includes('id="'+panel+'"'),"Brak panelu "+panel);
  assert.ok(files["public/app.js"].includes("agentPanel.hidden = !isAgent"),"Główny kontroler nie przełącza panelu Agenta");
  assert.ok(files["public/agent-ui.js"].includes('tab.addEventListener("click", refresh)'),"Agent musi odświeżać dane bez przejmowania nawigacji");
});
