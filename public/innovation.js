(() => {
  "use strict";
  const range=document.querySelector("#innovationCreativity");
  const value=document.querySelector("#innovationCreativityValue");
  const button=document.querySelector("#startInnovation");
  const challenge=document.querySelector("#innovationChallenge");
  const constraints=document.querySelector("#innovationConstraints");
  const output=document.querySelector("#innovationOutput");
  const status=document.querySelector("#innovationStatus");
  range?.addEventListener("input",()=>{if(value)value.textContent=range.value;});
  button?.addEventListener("click",async()=>{
    const idea=challenge?.value.trim();
    if(!idea){status.textContent="Najpierw opisz problem lub pomysł.";return;}
    button.disabled=true;status.textContent="Mózg generuje koncepcje, następnie przeprowadzi krytyczną ocenę…";
    output.textContent="Pracuję. To może potrwać dłużej niż zwykła odpowiedź.";
    try{
      const response=await fetch("/api/innovation",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({challenge:idea,constraints:constraints?.value||"",creativity:Number(range?.value||85)})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Błąd "+response.status);
      output.textContent="KONCEPCJE\\n\\n"+data.concepts+"\\n\\nKRYTYCZNA OCENA I PLAN PROTOTYPU\\n\\n"+data.review+"\\n\\nModel: "+data.model+". Dwa przebiegi. "+data.note;
      status.textContent="Sesja zakończona. Wybierz koncepcję i sprawdź ją eksperymentalnie.";
    }catch(error){status.textContent="Błąd: "+error.message;output.textContent="";}
    finally{button.disabled=false;}
  });
  const slider=document.querySelector("#brainCreativity"),sliderValue=document.querySelector("#brainCreativityValue");
  slider?.addEventListener("input",()=>{if(sliderValue)sliderValue.textContent=slider.value;});
})();