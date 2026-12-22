(() => {
"use strict";
const $=s=>document.querySelector(s);
const goal=$("#aiPromptGoal"),style=$("#aiPromptStyle"),result=$("#aiPromptResult"),status=$("#aiPromptStatus");
async function makePrompt(kind){
 const subject=goal.value.trim();if(!subject){status.textContent="Najpierw opisz, co chcesz stworzyć.";return;}
 const buttons=[$("#buildImagePrompt"),$("#buildVideoPrompt")];buttons.forEach(b=>b.disabled=true);
 status.textContent="Mózg przygotowuje szczegółowy prompt…";
 try{
  const request=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({role:"brain",history:[],message:kind==="image"?"Przygotuj jeden szczegółowy prompt do generatora obrazów. Opis: "+subject+". Styl i szczegóły: "+style.value+". Uwzględnij kompozycję, oświetlenie, perspektywę, materiały, atmosferę i negatywny prompt. Zwróć gotowy prompt po angielsku oraz krótkie objaśnienie po polsku.":"Przygotuj profesjonalny prompt do generatora wideo. Pomysł: "+subject+". Styl i szczegóły: "+style.value+". Opisz scenę, ruch kamery, ruch postaci, oświetlenie, ciągłość, czas ujęcia i dźwięk. Zwróć gotowy prompt po angielsku oraz krótkie objaśnienie po polsku."})});
  const data=await request.json();if(!request.ok)throw new Error(data.error||"Błąd "+request.status);
  result.value=data.answer||"Brak odpowiedzi.";status.textContent="Prompt gotowy. Skopiuj go do wybranego generatora.";
 }catch(e){status.textContent="Nie udało się przygotować promptu: "+e.message;}
 finally{buttons.forEach(b=>b.disabled=false);}
}
$("#buildImagePrompt")?.addEventListener("click",()=>makePrompt("image"));
$("#buildVideoPrompt")?.addEventListener("click",()=>makePrompt("video"));
$("#copyAiPrompt")?.addEventListener("click",async()=>{
 if(!result.value.trim()){status.textContent="Najpierw wygeneruj prompt.";return;}
 try{await navigator.clipboard.writeText(result.value);status.textContent="Skopiowano prompt.";}
 catch{result.select();status.textContent="Zaznaczyłem tekst — skopiuj go ręcznie.";}
});
const file=$("#studioImageFile"),canvas=$("#drawingCanvas");
let loadedImage=null;
function drawImage(filter="none"){
 if(!loadedImage||!canvas)return;
 const ctx=canvas.getContext("2d");ctx.save();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
 const scale=Math.min(canvas.width/loadedImage.width,canvas.height/loadedImage.height);
 const w=loadedImage.width*scale,h=loadedImage.height*scale;
 ctx.filter=filter;ctx.drawImage(loadedImage,(canvas.width-w)/2,(canvas.height-h)/2,w,h);ctx.restore();
 const s=$("#studioStatus");if(s)s.textContent="Zdjęcie wczytane. Możesz rysować na nim i zapisać wynik jako PNG.";
}
file?.addEventListener("change",()=>{
 const f=file.files?.[0];if(!f)return;
 if(!f.type.startsWith("image/")){alert("Wybierz plik graficzny.");return;}
 if(f.size>15*1024*1024){alert("Maksymalny rozmiar zdjęcia to 15 MB.");file.value="";return;}
 const url=URL.createObjectURL(f),img=new Image();
 img.onload=()=>{loadedImage=img;drawImage();URL.revokeObjectURL(url);};
 img.onerror=()=>{URL.revokeObjectURL(url);alert("Nie udało się otworzyć tego zdjęcia.");};
 img.src=url;
});
$("#filterOriginal")?.addEventListener("click",()=>drawImage("none"));
$("#filterBright")?.addEventListener("click",()=>drawImage("brightness(1.18)"));
$("#filterContrast")?.addEventListener("click",()=>drawImage("contrast(1.25)"));
$("#filterMono")?.addEventListener("click",()=>drawImage("grayscale(1)"));
$("#filterWarm")?.addEventListener("click",()=>drawImage("sepia(.38) saturate(1.15)"));
})();