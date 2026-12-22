(() => {
  "use strict";
  const $=selector=>document.querySelector(selector);
  const range=$("#innovationCreativity"),value=$("#innovationCreativityValue"),button=$("#startInnovation");
  const challenge=$("#innovationChallenge"),constraints=$("#innovationConstraints"),output=$("#innovationOutput"),status=$("#innovationStatus");
  const tab=$('[data-tab="innovation"]');
  const storageKey="wn_autonomous_innovation_v1";
  const defaultChallenge="Samodzielnie opracuj nowe, praktyczne wynalazki i rozwiązania cyfrowe, które Wspólna Nadzieja może rozwijać przy budżecie bliskim 0 zł. Szukaj pomysłów oryginalnych, wykonalnych na Androidzie i możliwych do przetestowania małymi krokami. Uwzględnij produkty cyfrowe, narzędzia AI, automatyzację pracy i rozwiązania przydatne ludziom. Nie ograniczaj się do funkcji już istniejących w aplikacji.";
  let running=false;
  range?.addEventListener("input",()=>{if(value)value.textContent=range.value;});
  function restore(){
    try{
      const saved=JSON.parse(localStorage.getItem(storageKey)||"null");
      if(saved?.text){output.textContent=saved.text;status.textContent="Ostatnia autonomiczna sesja: "+new Date(saved.at).toLocaleString("pl-PL")+". Nowa sesja uruchomi się automatycznie po 24 godzinach.";}
    }catch{}
  }
  async function runInnovation(force=false){
    if(running)return;
    let saved=null;try{saved=JSON.parse(localStorage.getItem(storageKey)||"null");}catch{}
    if(!force&&saved?.at&&Date.now()-Date.parse(saved.at)<24*60*60*1000){restore();return;}
    running=true;if(button)button.disabled=true;
    const idea=challenge?.value.trim()||defaultChallenge;
    status.textContent="Mózg samodzielnie tworzy koncepcje, ocenia ryzyka i wybiera eksperymenty…";
    output.textContent="Autonomiczna sesja laboratorium AI trwa. Nie musisz podawać pomysłu.";
    try{
      const response=await fetch("/api/innovation",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({challenge:idea,constraints:constraints?.value||"Budżet startowy 0 zł; Android; rozwiązania legalne, bezpieczne i możliwe do prototypowania.",creativity:Number(range?.value||90)})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Błąd "+response.status);
      const text="AUTONOMICZNE LABORATORIUM WYNALAZKÓW\n\nKONCEPCJE\n\n"+data.concepts+"\n\nKRYTYCZNA OCENA I PLAN PROTOTYPU\n\n"+data.review+"\n\nModel: "+data.model+". Dwa przebiegi. "+data.note;
      output.textContent=text;
      const record={at:new Date().toISOString(),text,challenge:idea};
      try{localStorage.setItem(storageKey,JSON.stringify(record));}catch{}
      status.textContent="Sesja zakończona. Mózg sam wybrał koncepcje do dalszych testów. Następna automatyczna sesja za 24 godziny.";
      window.dispatchEvent(new CustomEvent("wn:innovation-ready",{detail:record}));
    }catch(error){status.textContent="Autonomiczna analiza nie powiodła się: "+error.message;output.textContent="Nie udało się przeprowadzić sesji. Spróbuję ponownie przy następnym otwarciu modułu.";}
    finally{running=false;if(button)button.disabled=false;}
  }
  button?.addEventListener("click",()=>runInnovation(true));
  tab?.addEventListener("click",()=>runInnovation(false));
  restore();
})();