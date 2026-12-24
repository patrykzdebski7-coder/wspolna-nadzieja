(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const memoryKey = "wn_business_learning_v1";
  const getMemory = () => {
    try { const x = JSON.parse(localStorage.getItem(memoryKey) || "[]"); return Array.isArray(x) ? x.slice(-20) : []; }
    catch { return []; }
  };
  const setOutput = (id, value) => { const el=$(id); if(el) el.textContent=value; };
  async function post(url, body) {
    const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error || "Błąd serwera "+response.status);
    return data;
  }

  const autoBusinessKey="wn_autonomous_business_last_run_v1";
  let autoBusinessStarted=false;
  function maybeRunAutonomousBusiness(){
    if(autoBusinessStarted)return;
    autoBusinessStarted=true;
    let last=0;try{last=Date.parse(localStorage.getItem(autoBusinessKey)||"")||0;}catch{}
    if(Date.now()-last<24*60*60*1000)return;
    const button=$("runBusiness");
    if(!button)return;
    
    const goal=$("bizGoal");
    if(goal&&!goal.value.trim())goal.value="Samodzielnie znajdź legalną drogę do pierwszego przychodu dla Wspólnej Nadziei. Opracuj ofertę, produkt cyfrowy lub usługę, przygotuj materiały i plan zdobycia klienta.";
    runBusiness(true);
  }
  document.querySelector('[data-tab="business"]')?.addEventListener("click",maybeRunAutonomousBusiness);
  window.addEventListener("wn:business-run-now",maybeRunAutonomousBusiness);

  const businessReportKey="wn_business_reports_v1";
  let currentBusinessReport="";
  const salesPipelineKey="wn_sales_pipeline_v1";
  const salesStages=[
    {value:"lead",label:"Nowy kontakt"},
    {value:"contacted",label:"Kontakt nawiązany"},
    {value:"offer",label:"Oferta wysłana"},
    {value:"won",label:"Wygrana — płatność potwierdzona"},
    {value:"lost",label:"Utracony"}
  ];
  function getSalesLeads(){
    try{
      const value=JSON.parse(localStorage.getItem(salesPipelineKey)||"[]");
      return Array.isArray(value)?value.filter(item=>item&&typeof item.id==="string"&&typeof item.name==="string"&&typeof item.offer==="string"&&Number.isFinite(item.value)&&salesStages.some(stage=>stage.value===item.stage)).slice(0,100):[];
    }catch{return [];}
  }
  function saveSalesLeads(items){try{localStorage.setItem(salesPipelineKey,JSON.stringify(items.slice(0,100)));}catch{setOutput("salesPipelineMetrics","Nie udało się zapisać danych. Sprawdź wolne miejsce w pamięci przeglądarki.");}}
  function exportSalesPipeline(){
    const items=getSalesLeads();
    if(!items.length){setOutput("salesPipelineMetrics","Brak wpisów do eksportu.");return;}
    const quote=value=>{
      const raw=String(value??"");
      const safe=/^[\\s]*[=+@-]/.test(raw)?"'"+raw:raw;
      return '"'+safe.replaceAll('"','""')+'"';
    };
    const rows=[["Klient / firma","Usługa / oferta","Wartość PLN","Etap","Data dodania"],...items.map(item=>[item.name,item.offer,item.value,salesStages.find(stage=>stage.value===item.stage)?.label||item.stage,item.createdAt||""])];
    const csv="\uFEFF"+rows.map(row=>row.map(quote).join(";")).join("\r\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const link=document.createElement("a");link.href=url;link.download="wspolna-nadzieja-lejek-"+new Date().toISOString().slice(0,10)+".csv";
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  $("exportSalesPipeline")?.addEventListener("click",exportSalesPipeline);
  function renderSalesPipeline(){
    const list=$("salesLeadList"),metrics=$("salesPipelineMetrics");if(!list||!metrics)return;
    const items=getSalesLeads();
    const active=items.filter(item=>["lead","contacted","offer"].includes(item.stage));
    const won=items.filter(item=>item.stage==="won");
    const money=value=>new Intl.NumberFormat("pl-PL",{style:"currency",currency:"PLN",maximumFractionDigits:0}).format(value);
    metrics.textContent="Szanse w toku: "+active.length+" ("+money(active.reduce((sum,item)=>sum+item.value,0))+") · Potwierdzone wygrane: "+won.length+" ("+money(won.reduce((sum,item)=>sum+item.value,0))+") · Łącznie wpisów: "+items.length;
    list.replaceChildren();
    if(!items.length){const empty=document.createElement("p");empty.className="muted";empty.textContent="Dodaj pierwszą szansę sprzedaży. Aktualizuj etap po każdej rzeczywistej rozmowie lub płatności.";list.append(empty);return;}
    items.forEach(item=>{
      const row=document.createElement("div");row.className="business-card";
      const heading=document.createElement("strong");heading.textContent=item.name+" — "+item.offer+" ("+money(item.value)+")";
      const controls=document.createElement("div");controls.className="business-fields";
      const stage=document.createElement("select");stage.setAttribute("aria-label","Etap: "+item.name);
      salesStages.forEach(optionData=>{const option=document.createElement("option");option.value=optionData.value;option.textContent=optionData.label;stage.append(option);});
      stage.value=item.stage;
      stage.addEventListener("change",()=>{const current=getSalesLeads();const found=current.find(entry=>entry.id===item.id);if(found){found.stage=stage.value;saveSalesLeads(current);renderSalesPipeline();}});
      const remove=document.createElement("button");remove.type="button";remove.textContent="Usuń";remove.addEventListener("click",()=>{saveSalesLeads(getSalesLeads().filter(entry=>entry.id!==item.id));renderSalesPipeline();});
      controls.append(stage,remove);row.append(heading,controls);list.append(row);
    });
  }
  $("salesLeadForm")?.addEventListener("submit",event=>{
    event.preventDefault();
    const name=$("salesLeadName")?.value.trim()||"",offer=$("salesLeadOffer")?.value.trim()||"",value=Number($("salesLeadValue")?.value),stage=$("salesLeadStage")?.value;
    if(!name||!offer||!Number.isFinite(value)||value<0||value>10000000||!salesStages.some(item=>item.value===stage)){setOutput("salesPipelineMetrics","Sprawdź nazwę, ofertę, kwotę i etap.");return;}
    const items=getSalesLeads();if(items.length>=100){setOutput("salesPipelineMetrics","Limit 100 wpisów. Usuń nieaktualne pozycje przed dodaniem kolejnych.");return;}
    items.unshift({id:Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8),name:name.slice(0,100),offer:offer.slice(0,160),value,stage,createdAt:new Date().toISOString()});
    saveSalesLeads(items);event.currentTarget.reset();renderSalesPipeline();
  });
  renderSalesPipeline();
  function getBusinessReports(){try{const x=JSON.parse(localStorage.getItem(businessReportKey)||"[]");return Array.isArray(x)?x.slice(0,30):[];}catch{return [];}}
  function refreshBusinessReportHistory(selected){
    const select=$("businessReportHistory");if(!select)return;const reports=getBusinessReports();select.replaceChildren();
    if(!reports.length){const option=document.createElement("option");option.value="";option.textContent="Brak raportów";select.append(option);return;}
    reports.forEach((report,index)=>{const option=document.createElement("option");option.value=String(index);option.textContent=report.date+" — "+report.title;select.append(option);});
    if(selected!==undefined)select.value=String(selected);
  }
  function showBusinessReport(report){
    currentBusinessReport=report?.text||"";
    const preview=$("businessReportPreview");if(preview)preview.textContent=currentBusinessReport||"Raport pojawi się po pierwszej analizie.";
    ["downloadBusinessReport","copyBusinessReport"].forEach(id=>{const button=$(id);if(button)button.disabled=!currentBusinessReport;});
  }
  function saveBusinessReport(report){
    try{localStorage.setItem(businessReportKey,JSON.stringify([report,...getBusinessReports()].slice(0,30)));}catch{}
    refreshBusinessReportHistory(0);showBusinessReport(report);
  }
  function downloadBusinessReport(){
    if(!currentBusinessReport)return;
    const blob=new Blob([currentBusinessReport],{type:"text/plain;charset=utf-8"});
    const url=URL.createObjectURL(blob);const link=document.createElement("a");
    link.href=url;link.download="sprawozdanie-przedsiebiorca-"+new Date().toISOString().slice(0,10)+".txt";
    document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
  }

  async function runBusiness(autonomous=false) {
    const button=$("runBusiness"); if(button.disabled) return;
    button.disabled=true; setOutput("businessOutput","Analizuję możliwości i przygotowuję plan…");
    try {
      const learned=getMemory();
      const data=await post("/api/entrepreneur",{
        goal:$("bizGoal").value, location:$("bizLocation").value, skills:$("bizSkills").value,
        budget:$("bizBudget").value, availableTime:$("bizTime").value,
        mode:autonomous?"autonomous-daily-opportunity":"daily-plan", userData:[$("bizData").value, "Wnioski z poprzednich analiz: "+(learned.join(" | ") || "brak")].join("\n")
      });
      if(autonomous){try{localStorage.setItem(autoBusinessKey,new Date().toISOString());}catch{}}
      const out=$("businessOutput"); out.textContent=(autonomous?"AUTONOMICZNY PRZEGLĄD BIZNESOWY\n\n":"")+data.answer+"\n\n"+(data.note||"");
      const stamp=new Date().toLocaleString("pl-PL");
      const report=["SPRAWOZDANIE PRZEDSIĘBIORCY AI — WSPÓLNA NADZIEJA","Data: "+stamp,"Cel: "+$("bizGoal").value,"Lokalizacja: "+$("bizLocation").value,"Umiejętności: "+$("bizSkills").value,"Budżet: "+$("bizBudget").value,"Czas: "+$("bizTime").value,"","DANE WEJŚCIOWE",$("bizData").value||"Brak dodatkowych danych","","ANALIZA",data.answer||"Brak wyniku","","STATUS DZIAŁAŃ","Wykonano: analizę AI i przygotowanie raportu.",autonomous?"Tryb: automatyczna analiza uruchomiona po otwarciu modułu, maksymalnie raz na 24 godziny.":"Tryb: analiza uruchomiona ręcznie.","Nie wykonano: kontaktu z klientami, publikacji, zakupów, płatności ani żadnych innych działań zewnętrznych.","Wymaga Twojej osobnej zgody: każda czynność poza aplikacją.","","UWAGI",data.note||"Brak dodatkowych uwag.","","Raport jest zapisywany lokalnie w tej przeglądarce. Szacunki nie gwarantują przychodu."].join("\n");
      saveBusinessReport({date:stamp,title:"Plan zarobkowy",text:report});
      if(!document.querySelector("#saveBusinessLearning")) {
        const save=document.createElement("button"); save.id="saveBusinessLearning"; save.type="button"; save.textContent="Zapisz wnioski do pamięci projektu";
        save.addEventListener("click",()=>{
          const note=prompt("Zapisz krótką lekcję, preferencję lub wynik, który AI ma uwzględniać w kolejnych analizach:", "");
          if(!note || !note.trim()) return;
          const all=getMemory(); all.push(note.trim().slice(0,500)); localStorage.setItem(memoryKey,JSON.stringify(all.slice(-20)));
          save.textContent="Wniosek zapisany lokalnie ✓";
        });
        out.append(document.createElement("br"),save);
      }
    } catch(error) { if(autonomous)autoBusinessStarted=false; setOutput("businessOutput","Nie udało się przeanalizować: "+error.message); }
    finally { button.disabled=false; }
  }
  async function draftMessage() {
    const brief=$("clientBrief").value.trim(); if(!brief){setOutput("clientDraft","Najpierw opisz klienta i ofertę.");return;}
    const button=$("draftClientMessage");button.disabled=true;setOutput("clientDraft","Przygotowuję szkic…");
    try {
      const data=await post("/api/entrepreneur",{goal:"Przygotuj krótki, uczciwy i nienachalny szkic pierwszej wiadomości do potencjalnego klienta. Bez fałszywych obietnic i bez udawania wcześniejszej relacji. Zakończ prostym pytaniem o możliwość rozmowy.",mode:"draft-outreach",location:$("bizLocation").value,skills:$("bizSkills").value,budget:$("bizBudget").value,availableTime:$("bizTime").value,userData:brief});
      $("clientDraft").value=data.answer;
    } catch(error){$("clientDraft").value="Błąd: "+error.message;}
    finally{button.disabled=false;}
  }
  async function analyzeFootball() {
    const button=$("analyzeFootball"); if(button.disabled) return;
    button.disabled=true;setOutput("footballOutput","Analizuję podane statystyki i niepewność…");
    try {
      const data=await post("/api/football-analysis",{
        match:$("footballMatch").value,date:$("footballDate").value,odds:$("footballOdds").value,
        stats:$("footballStats").value,notes:$("footballNotes").value
      });
      setOutput("footballOutput",data.answer+"\n\n"+(data.note||""));
    } catch(error){setOutput("footballOutput","Nie udało się przeanalizować meczu: "+error.message);}
    finally{button.disabled=false;}
  }

  function openFreeSearch() {
    const category=$("freeItemType").value;
    const area=$("freeSearchArea").value.trim()||"Polska i cały świat";
    const terms = {
      "małe AGD i elektronika":"electronics appliances small household electrical",
      "narzędzia i sprzęt warsztatowy":"tools workshop equipment hand tools",
      "meble i wyposażenie domu":"furniture home household",
      "rowery i sprzęt sportowy":"bicycles bikes sports equipment",
      "książki, gry i zabawki":"books games toys",
      "materiały budowlane i pozostałości po remontach":"building materials renovation leftovers",
      "dowolne przedmioty o wysokim popycie":"free stuff giveaway household goods"
    };
    const giveaway='"oddam za darmo" OR "oddam" OR "za darmo" OR "free stuff" OR "free to collect" OR "free pickup" OR "zu verschenken" OR "kostenlos abzugeben" OR "à donner" OR "don gratuit" OR "regalo" OR "gratis" OR "se regala" OR "grátis" OR "doação"';
    const portals='site:olx.pl OR site:kleinanzeigen.de OR site:leboncoin.fr OR site:subito.it OR site:wallapop.com OR site:marktplaats.nl OR site:gumtree.com OR site:craigslist.org OR site:freecycle.org OR site:trashnothing.com OR site:facebook.com/marketplace';
    const q='('+giveaway+') ('+category+' OR '+(terms[category]||category)+') ('+portals+') '+area;
    window.open("https://www.google.com/search?q="+encodeURIComponent(q),"_blank","noopener");
  }
  const freeReportKey="wn_free_hunter_reports_v1";
  let currentFreeReport="";
  function getFreeReports(){try{const x=JSON.parse(localStorage.getItem(freeReportKey)||"[]");return Array.isArray(x)?x.slice(0,30):[];}catch{return [];}}
  function refreshFreeReportHistory(selected){
    const select=$("freeReportHistory");if(!select)return;const reports=getFreeReports();select.innerHTML="";
    if(!reports.length){const o=document.createElement("option");o.value="";o.textContent="Brak zapisanych raportów";select.appendChild(o);return;}
    reports.forEach((r,i)=>{const o=document.createElement("option");o.value=String(i);o.textContent=r.date+" — "+r.category;select.appendChild(o);});
    if(selected!==undefined)select.value=String(selected);
  }
  function showFreeReport(report){currentFreeReport=report?report.text:"";const p=$("freeReportPreview");if(p)p.textContent=currentFreeReport||"Raport pojawi się po przeprowadzeniu analizy.";["downloadFreeReport","copyFreeReport"].forEach(id=>{const b=$(id);if(b)b.disabled=!currentFreeReport;});}
  function saveFreeReport(report){const reports=[report,...getFreeReports()].slice(0,30);try{localStorage.setItem(freeReportKey,JSON.stringify(reports));}catch{}refreshFreeReportHistory(0);showFreeReport(report);}
  function downloadCurrentFreeReport(){if(!currentFreeReport)return;const blob=new Blob([currentFreeReport],{type:"text/plain;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="raport-lowca-okazji-"+new Date().toISOString().slice(0,10)+".txt";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);}
  async function analyzeFreeItems() {
    const listings=$("freeListings").value.trim();
    const category=$("freeItemType").value;
    if(!listings){setOutput("freeFinderOutput","Najpierw otwórz wyszukiwanie i wklej 1–5 znalezionych ogłoszeń lub ich opisy.");return;}
    const button=$("analyzeFreeItems");if(button.disabled)return;
    button.disabled=true;setOutput("freeFinderOutput","Porównuję potencjalną cenę odsprzedaży, koszty, popyt i ryzyko…");
    try {
      const data=await post("/api/entrepreneur",{
        goal:"Działasz jak profesjonalny analityk rynku rzeczy używanych i audytor ryzyka. Przeanalizuj każde ogłoszenie osobno, nie dopowiadaj brakujących faktów. Dla każdej pozycji podaj: identyfikację i kompletność; stan potwierdzony vs nieznany; sygnały oszustwa i ryzyko prawne; realny popyt (tylko jeśli są dane); orientacyjną cenę odsprzedaży jako przedział i poziom pewności; koszty odbioru/paliwa/wysyłki/czyszczenia/naprawy/opakowania/prowizji; szacowany zysk netto i czas zamrożenia pieniędzy, jeśli można to policzyć. Nie traktuj ceny ofertowej jako ceny transakcyjnej. Gdy brak danych, podaj wzór i poproś o brakujące informacje zamiast wymyślać kwoty. Przyznaj ocenę 0–100 według: marża 25 pkt, popyt i szybkość sprzedaży 20, stan/kompletność 15, łatwość logistyki 15, wiarygodność ogłoszenia 15, ryzyko i nakład pracy 10 (odejmuj punkty za ryzyko). Odrzuć podejrzane, niebezpieczne, kradzione, wycofane z rynku, wadliwe elektrycznie lub nieopłacalne przedmioty. Wskaż maksymalnie 3 najlepsze okazje i uzasadnij także, dlaczego pozostałe odpadają. Dodaj krótką listę pytań do właściciela i szkic wiadomości bez wysyłania. Wynik rozdziel na fakty, założenia i rzeczy do sprawdzenia. Nie gwarantuj zysku i nie zmyślaj aktualnych cen, dostępności ani popytu.",
        mode:"free-resale-opportunity",location:$("freeSearchArea").value,skills:$("bizSkills").value,budget:$("bizBudget").value,availableTime:$("bizTime").value,
        userData:"Kategoria: "+category+"\nOgłoszenia do oceny:\n"+listings
      });
      const stamp=new Date().toLocaleString("pl-PL");
      const reportText=["RAPORT ŁOWCY OKAZJI — WSPÓLNA NADZIEJA","Data wygenerowania: "+stamp,"Zakres: "+($("freeSearchArea").value||"nie podano"),"Kategoria: "+category,"","MATERIAŁ WEJŚCIOWY",listings,"","ANALIZA I RANKING",data.answer||"Brak treści analizy.","","UWAGI SYSTEMOWE",data.note||"Brak dodatkowych uwag.","","Zastrzeżenie: to szacunki AI na podstawie dostarczonych danych, nie gwarancja sprzedaży ani zysku. Zweryfikuj stan, własność, aktualność oferty, cenę transakcyjną i koszty przed odbiorem."].join("\n");
      setOutput("freeFinderOutput",data.answer+"\n\n"+(data.note||""));
      saveFreeReport({date:stamp,category,text:reportText});
    } catch(error){setOutput("freeFinderOutput","Błąd analizy: "+error.message);}
    finally{button.disabled=false;}
  }
  refreshFreeReportHistory();
  $("freeReportHistory")?.addEventListener("change",()=>{const item=getFreeReports()[Number($("freeReportHistory").value)];if(item)showFreeReport(item);});
  $("downloadFreeReport")?.addEventListener("click",downloadCurrentFreeReport);
  $("copyFreeReport")?.addEventListener("click",async()=>{if(!currentFreeReport)return;try{await navigator.clipboard.writeText(currentFreeReport);setOutput("freeFinderOutput","Raport skopiowany.");}catch{setOutput("freeFinderOutput","Nie udało się skopiować. Pobierz raport TXT.");}});
  $("openFreeSearch")?.addEventListener("click",openFreeSearch);
  $("analyzeFreeItems")?.addEventListener("click",analyzeFreeItems);

  refreshBusinessReportHistory();
  $("businessReportHistory")?.addEventListener("change",()=>{const report=getBusinessReports()[Number($("businessReportHistory").value)];if(report)showBusinessReport(report);});
  $("downloadBusinessReport")?.addEventListener("click",downloadBusinessReport);
  $("copyBusinessReport")?.addEventListener("click",async()=>{if(!currentBusinessReport)return;try{await navigator.clipboard.writeText(currentBusinessReport);setOutput("businessOutput","Raport skopiowany.");}catch{setOutput("businessOutput","Nie udało się skopiować raportu. Pobierz plik TXT.");}});
  $("runBusiness")?.addEventListener("click",runBusiness);
  $("draftClientMessage")?.addEventListener("click",draftMessage);
  $("copyClientDraft")?.addEventListener("click",async()=>{
    try { await navigator.clipboard.writeText($("clientDraft").value); setOutput("businessOutput","Szkic skopiowany do schowka."); }
    catch { setOutput("businessOutput","Nie udało się skopiować. Zaznacz tekst i skopiuj ręcznie."); }
  });
  $("analyzeFootball")?.addEventListener("click",analyzeFootball);
})();