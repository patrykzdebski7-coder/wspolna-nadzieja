(() => {
"use strict";
const $=s=>document.querySelector(s);
const panel=$("#avatarPanel");
if(!panel)return;
const orb=$("#avatarOrb"),state=$("#avatarState"),input=$("#avatarMessage"),out=$("#avatarOutput");
const mic=$("#avatarMic"),send=$("#avatarSend"),stop=$("#avatarStop"),correct=$("#avatarCorrect");
const lessonButton=$("#startLanguageLesson"),saveLesson=$("#saveLanguageLesson"),lessonOut=$("#languageLessonOutput");
let lastLesson="";
let recognition=null,ambient=null,oscillators=[],speaking=false,ambientMaster=null;
function status(t){state.textContent=t;}
function setSpeaking(v){speaking=v;orb.classList.toggle("speaking",v);}
function chooseVoice(){
 const select=$("#avatarVoice"),voices=window.speechSynthesis?.getVoices?.()||[];
 const old=select.value;select.replaceChildren(new Option("Automatyczny polski głos",""));
 voices.forEach((v,i)=>{const o=new Option(v.name+" ("+v.lang+")",String(i));select.add(o);});
 if(old)select.value=old;
}
if(window.speechSynthesis){chooseVoice();speechSynthesis.onvoiceschanged=chooseVoice;}
function speak(text){
 if(!window.speechSynthesis){status("Ta przeglądarka nie obsługuje syntezy mowy.");return;}
 speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(String(text).slice(0,3500));
 const voices=speechSynthesis.getVoices(),idx=$("#avatarVoice").value;
 u.voice=idx!==""?voices[Number(idx)]:voices.find(v=>/^pl(-|_)/i.test(v.lang))||null;
 u.lang=u.voice?.lang||"pl-PL";u.rate=Number($("#avatarRate").value||.95);
 u.onstart=()=>{setSpeaking(true);status("Awatar mówi…");};
 u.onend=()=>{setSpeaking(false);status("Gotowy do rozmowy");};
 u.onerror=()=>{setSpeaking(false);status("Nie udało się odtworzyć głosu.");};
 speechSynthesis.speak(u);
}
async function request(url,body){
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(d.error||"Błąd serwera "+r.status);
 return d;
}
async function submit(text){
 text=String(text||"").trim();if(!text)return;
 const command=/^pupun\b[,:\s-]*/i.test(text);
 const prompt=command
 ? "Użytkownik uruchomił tryb polecenia hasłem Pupun. Potraktuj dalszą treść jako konkretne polecenie. Wykonaj wszystko, co możesz zrobić w ramach tej aplikacji i dostępnych uprawnień. Jeśli zadanie wymaga dostępu do zewnętrznego konta, wysłania, publikacji, zakupu, płatności, usunięcia lub innego nieodwracalnego działania, przygotuj je i poproś o osobną zgodę. Nie twierdź, że wykonałeś czynność, której nie wykonałeś. Polecenie: "+text.replace(/^pupun\b[,:\s-]*/i,"")
 : text;
 out.textContent="Mózg analizuje…";status(command?"Tryb Pupun — analiza polecenia":"Przetwarzanie wiadomości…");
 send.disabled=true;
 try{
  const d=await request("/api/chat",{role:"brain",message:prompt,history:[]});
  out.textContent=d.answer||"Brak odpowiedzi.";
  speak(d.answer||"Nie otrzymałem odpowiedzi.");
 }catch(e){out.textContent="Nie udało się połączyć: "+e.message;status("Błąd połączenia");}
 finally{send.disabled=false;}
}
send.addEventListener("click",()=>submit(input.value));
input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();submit(input.value);}});
mic.addEventListener("click",()=>{
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){status("Rozpoznawanie mowy niedostępne. Użyj Chrome lub wpisz tekst.");return;}
 if(recognition){recognition.stop();recognition=null;}
 recognition=new SR();recognition.lang="pl-PL";recognition.interimResults=false;recognition.maxAlternatives=1;
 recognition.onstart=()=>{orb.classList.add("listening");status("Słucham. Zacznij od słowa Pupun…");mic.textContent="Słucham…";};
 recognition.onresult=e=>{const heard=e.results[0][0].transcript;input.value=heard;submit(heard);};
 recognition.onerror=e=>status("Mikrofon: "+e.error);
 recognition.onend=()=>{orb.classList.remove("listening");mic.textContent="🎙️ Mów do Pupun";recognition=null;};
 try{recognition.start();}catch(e){status("Nie można uruchomić mikrofonu.");}
});
stop.addEventListener("click",()=>{if(recognition)recognition.stop();if(window.speechSynthesis)speechSynthesis.cancel();setSpeaking(false);status("Głos zatrzymany.");});
correct.addEventListener("click",async()=>{
 const raw=input.value.trim();if(!raw){out.textContent="Najpierw wpisz tekst do poprawienia.";return;}
 correct.disabled=true;out.textContent="Poprawiam pisownię i styl…";
 try{const d=await request("/api/chat",{role:"brain",message:"Popraw poniższy tekst pod względem ortografii, interpunkcji, gramatyki i naturalności. Zachowaj dokładnie sens, ton, nazwy własne i liczby. Zwróć wyłącznie poprawioną wersję, bez komentarza:\n"+raw,history:[]});input.value=d.answer;out.textContent="Tekst poprawiony. Sprawdź go przed wysłaniem."; }
 catch(e){out.textContent="Nie udało się poprawić tekstu: "+e.message;}
 finally{correct.disabled=false;}
});
lessonButton.addEventListener("click",async()=>{
 const topic=$("#learnTopic").value.trim();if(!topic){lessonOut.textContent="Wpisz temat lekcji.";return;}
 lessonButton.disabled=true;lessonOut.textContent="Przygotowuję lekcję…";
 try{const d=await request("/api/language-lesson",{language:$("#learnLanguage").value,level:$("#learnLevel").value,topic});lastLesson=d.answer;lessonOut.textContent=d.answer;speak(d.answer);}
 catch(e){lessonOut.textContent="Nie udało się przygotować lekcji: "+e.message;}
 finally{lessonButton.disabled=false;}
});
saveLesson.addEventListener("click",()=>{
 if(!lastLesson){lessonOut.textContent="Najpierw przygotuj lekcję.";return;}
 try{const key="wn_language_notes_v1",items=JSON.parse(localStorage.getItem(key)||"[]");items.unshift({date:new Date().toISOString(),language:$("#learnLanguage").value,level:$("#learnLevel").value,topic:$("#learnTopic").value,content:lastLesson});localStorage.setItem(key,JSON.stringify(items.slice(0,30)));lessonOut.textContent+="\\n\\nZapisano lekcję lokalnie na tym urządzeniu.";}
 catch(e){lessonOut.textContent+="\\nNie udało się zapisać notatki.";}
});
function stopAmbient(){if(!ambient)return;try{oscillators.forEach(o=>{try{o.stop();}catch{}});ambient.close();}catch{}ambient=null;ambientMaster=null;oscillators=[];$("#ambientToggle").textContent="♫ Włącz muzykę tła";}
function startAmbient(){
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC){status("Audio niedostępne w tej przeglądarce.");return;}
 ambient=new AC();const master=ambient.createGain();ambientMaster=master;master.gain.value=Number($("#ambientVolume").value||.035);master.connect(ambient.destination);
 // Oryginalny, cichy ambient z kilku łagodnych tonów; bez zewnętrznych nagrań.
 [110,164.81,220,329.63].forEach((hz,i)=>{const o=ambient.createOscillator(),g=ambient.createGain();o.type=i%2?"sine":"triangle";o.frequency.value=hz;g.gain.value=[.18,.10,.08,.035][i];o.connect(g);g.connect(master);o.start();oscillators.push(o);});
 $("#ambientToggle").textContent="♫ Wyłącz muzykę tła";status("Włączono spokojne tło dźwiękowe.");
}
$("#ambientToggle").addEventListener("click",()=>ambient?stopAmbient():startAmbient());
$("#ambientVolume").addEventListener("input",e=>{if(ambientMaster)ambientMaster.gain.setTargetAtTime(Number(e.target.value),ambient.currentTime,.08);});
})();
