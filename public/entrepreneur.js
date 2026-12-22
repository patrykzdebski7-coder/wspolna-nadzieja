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
  async function runBusiness() {
    const button=$("runBusiness"); if(button.disabled) return;
    button.disabled=true; setOutput("businessOutput","Analizuję możliwości i przygotowuję plan…");
    try {
      const learned=getMemory();
      const data=await post("/api/entrepreneur",{
        goal:$("bizGoal").value, location:$("bizLocation").value, skills:$("bizSkills").value,
        budget:$("bizBudget").value, availableTime:$("bizTime").value,
        mode:"daily-plan", userData:[$("bizData").value, "Wnioski z poprzednich analiz: "+(learned.join(" | ") || "brak")].join("\n")
      });
      const out=$("businessOutput"); out.textContent=data.answer+"\n\n"+(data.note||"");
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
    } catch(error) { setOutput("businessOutput","Nie udało się przeanalizować: "+error.message); }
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
      "małe AGD i elektronika":"electronics appliances",
      "narzędzia i sprzęt warsztatowy":"tools workshop equipment",
      "meble i wyposażenie domu":"furniture home",
      "rowery i sprzęt sportowy":"bicycles sports equipment",
      "książki, gry i zabawki":"books games toys",
      "materiały budowlane i pozostałości po remontach":"building materials renovation leftovers",
      "dowolne przedmioty o wysokim popycie":"free stuff giveaway household goods"
    };
    const globalTerm=terms[category]||category;
    const q='("oddam za darmo" OR "za darmo" OR "free stuff" OR "free to collect" OR "zu verschenken" OR "à donner" OR "regalo" OR "gratis") '+category+' '+globalTerm+' '+area;
    const url="https://www.google.com/search?q="+encodeURIComponent(q);
    window.open(url,"_blank","noopener");
  }
  async function analyzeFreeItems() {
    const listings=$("freeListings").value.trim();
    const category=$("freeItemType").value;
    if(!listings){setOutput("freeFinderOutput","Najpierw otwórz wyszukiwanie i wklej 1–5 znalezionych ogłoszeń lub ich opisy.");return;}
    const button=$("analyzeFreeItems");if(button.disabled)return;
    button.disabled=true;setOutput("freeFinderOutput","Porównuję potencjalną cenę odsprzedaży, koszty, popyt i ryzyko…");
    try {
      const data=await post("/api/entrepreneur",{
        goal:"Jesteś Łowcą Okazji. Oceń podane ogłoszenia rzeczy oddawanych za darmo. Dla każdej rzeczy oszacuj realistyczny przedział ceny odsprzedaży, ale jasno zaznacz, że to hipoteza jeśli nie ma dowodów z zakończonych transakcji. Oceń popyt, łatwość transportu, czas czyszczenia/naprawy, kompletność, ryzyko ukrytych wad i oszustwa. Policz potencjalny zysk po kosztach transportu, części i opakowania, jeśli dane są dostępne. Ułóż ranking od najlepszej okazji. Odrzuć rzeczy niebezpieczne, potencjalnie kradzione, wadliwe elektrycznie lub wymagające drogich napraw. Podaj pytania do właściciela przed odbiorem i gotową, grzeczną wiadomość z pytaniem o odbiór. Na końcu wybierz maksymalnie 3 najlepsze okazje albo napisz uczciwie, że żadna się nie opłaca. Nie zmyślaj aktualnych cen ani popytu.",
        mode:"free-resale-opportunity",location:$("freeSearchArea").value,skills:$("bizSkills").value,budget:$("bizBudget").value,availableTime:$("bizTime").value,
        userData:"Kategoria: "+category+"\nOgłoszenia do oceny:\n"+listings
      });
      setOutput("freeFinderOutput",data.answer+"\n\n"+(data.note||""));
    } catch(error){setOutput("freeFinderOutput","Błąd analizy: "+error.message);}
    finally{button.disabled=false;}
  }
  $("openFreeSearch")?.addEventListener("click",openFreeSearch);
  $("analyzeFreeItems")?.addEventListener("click",analyzeFreeItems);
\n  $("runBusiness")?.addEventListener("click",runBusiness);
  $("draftClientMessage")?.addEventListener("click",draftMessage);
  $("copyClientDraft")?.addEventListener("click",async()=>{
    try { await navigator.clipboard.writeText($("clientDraft").value); setOutput("businessOutput","Szkic skopiowany do schowka."); }
    catch { setOutput("businessOutput","Nie udało się skopiować. Zaznacz tekst i skopiuj ręcznie."); }
  });
  $("analyzeFootball")?.addEventListener("click",analyzeFootball);
})();