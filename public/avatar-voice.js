(() => {
"use strict";
const $=s=>document.querySelector(s);
const panel=$("#avatarPanel");
if(!panel)return;
const orb=$("#avatarOrb"),stage=panel.querySelector(".avatar-stage"),state=$("#avatarState"),input=$("#avatarMessage"),out=$("#avatarOutput"),chatAvatarStrip=$(".chat-avatar-strip");
const mic=$("#avatarMic"),send=$("#avatarSend"),stop=$("#avatarStop"),correct=$("#avatarCorrect");
const lessonButton=$("#startLanguageLesson"),saveLesson=$("#saveLanguageLesson"),lessonOut=$("#languageLessonOutput");
const AVATAR_ID_KEY="wn_avatar_conversation_id_v1",AVATAR_HISTORY_KEY="wn_avatar_history_v1";
function makeConversationId(){return globalThis.crypto?.randomUUID?.()||("wn-avatar-"+Date.now()+"-"+Math.random().toString(36).slice(2));}
function readAvatarHistory(){try{const value=JSON.parse(localStorage.getItem(AVATAR_HISTORY_KEY)||"[]");return Array.isArray(value)?value.filter(item=>item&&["user","assistant"].includes(item.role)&&typeof item.content==="string").slice(-60):[];}catch{return [];}}
let avatarConversationId="";
try{avatarConversationId=localStorage.getItem(AVATAR_ID_KEY)||"";if(!/^[a-zA-Z0-9_-]{1,128}$/.test(avatarConversationId))avatarConversationId="";if(!avatarConversationId){avatarConversationId=makeConversationId();localStorage.setItem(AVATAR_ID_KEY,avatarConversationId);}}catch{avatarConversationId=makeConversationId();}
let avatarHistory=readAvatarHistory();
let lastLesson="",mediaRecorder=null,microphoneStream=null,audioChunks=[],recordingTimer=null,cancelRecording=false,ambient=null,oscillators=[],ambientMaster=null;
function saveAvatarHistory(){try{avatarHistory=avatarHistory.slice(-60);localStorage.setItem(AVATAR_HISTORY_KEY,JSON.stringify(avatarHistory));}catch(error){console.warn("Historia awatara nie została zapisana lokalnie:",error);}}
function renderAvatarHistory(){out.textContent=avatarHistory.length?avatarHistory.slice(-12).map(item=>(item.role==="user"?"Ty":"Pupun")+": "+item.content).join("\n\n"):"Cześć. Jestem Pupun, awatarem Wspólnej Nadziei. Możesz do mnie napisać albo użyć mikrofonu.";}
async function restoreAvatarConversation(){try{const response=await fetch("/api/conversations/"+encodeURIComponent(avatarConversationId));const data=await response.json().catch(()=>({}));if(response.ok&&data.database&&Array.isArray(data.history)&&data.history.length>avatarHistory.length){avatarHistory=data.history;saveAvatarHistory();}renderAvatarHistory();}catch(error){console.warn("Przywracanie historii awatara:",error.message);renderAvatarHistory();}}
function status(value){state.textContent=value;}
function setVisual(mode){stage.classList.toggle("listening",mode==="listening");stage.classList.toggle("speaking",mode==="speaking");}
const VOICE_PROFILE_KEY="wn_voice_profiles_v1";
const VOICE_PROFILES={
 pupun:{rate:.95,pitch:1.08,label:"Pupun"},
 brain:{rate:.98,pitch:.96,label:"Mózg"},
 advisor:{rate:.91,pitch:.91,label:"Doradca"}
};
function readVoiceSettings(){
 try{const saved=JSON.parse(localStorage.getItem(VOICE_PROFILE_KEY)||"{}");return saved&&typeof saved==="object"?saved:{};}
 catch{return {};}
}
let voiceSettings=readVoiceSettings();
function saveVoiceSettings(){
 try{localStorage.setItem(VOICE_PROFILE_KEY,JSON.stringify(voiceSettings));}
 catch(error){console.warn("Nie udało się zapisać profilu głosu:",error);}
}
function activeVoiceProfile(){
 const select=$("#avatarVoiceProfile"),key=select?.value||"pupun";
 return VOICE_PROFILES[key]?key:"pupun";
}
function applyVoiceProfile(){
 const key=activeVoiceProfile(),profile=VOICE_PROFILES[key],saved=voiceSettings[key]||{};
 const rate=$("#avatarRate");
 if(rate)rate.value=String(saved.rate??profile.rate);
}
function chooseVoice(){
 const select=$("#avatarVoice"),voices=window.speechSynthesis?.getVoices?.()||[];
 if(!select)return;const old=select.value||voiceSettings.selectedVoice||"";
 select.replaceChildren(new Option("Automatyczny polski głos",""));
 voices.forEach((v,i)=>select.add(new Option(v.name+" ("+v.lang+")",String(i))));
 if(old&&Array.from(select.options).some(option=>option.value===old))select.value=old;
}
const profileSelect=$("#avatarVoiceProfile"),voiceSelect=$("#avatarVoice"),rateControl=$("#avatarRate");
if(profileSelect){
 const savedProfile=voiceSettings.activeProfile;
 if(savedProfile&&VOICE_PROFILES[savedProfile])profileSelect.value=savedProfile;
 profileSelect.addEventListener("change",()=>{voiceSettings.activeProfile=activeVoiceProfile();saveVoiceSettings();applyVoiceProfile();});
}
if(rateControl)rateControl.addEventListener("change",()=>{
 const key=activeVoiceProfile(),profile=VOICE_PROFILES[key];
 voiceSettings[key]={...(voiceSettings[key]||{}),rate:Number(rateControl.value),pitch:voiceSettings[key]?.pitch??profile.pitch};
 saveVoiceSettings();
});
if(voiceSelect)voiceSelect.addEventListener("change",()=>{
 voiceSettings.selectedVoice=voiceSelect.value;saveVoiceSettings();
});
applyVoiceProfile();
if(window.speechSynthesis){chooseVoice();speechSynthesis.onvoiceschanged=chooseVoice;}
function speak(text){
 if(!window.speechSynthesis){status("Odpowiedź tekstowa gotowa — synteza mowy niedostępna.");return;}
 speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(String(text).slice(0,3500));
 const voices=speechSynthesis.getVoices(),idx=$("#avatarVoice")?.value||"";
 const key=activeVoiceProfile(),profile=VOICE_PROFILES[key],saved=voiceSettings[key]||{};
 utterance.voice=idx!==""?voices[Number(idx)]:voices.find(v=>/^pl([-_]|$)/i.test(v.lang))||null;
 utterance.lang=utterance.voice?.lang||"pl-PL";
 utterance.rate=Number($("#avatarRate")?.value||saved.rate||profile.rate);
 utterance.pitch=Number(saved.pitch??profile.pitch);
 utterance.onstart=()=>{setVisual("speaking");chatAvatarStrip?.classList.add("speaking");status(VOICE_PROFILES[key].label+" mówi…");};
 utterance.onend=()=>{setVisual("");chatAvatarStrip?.classList.remove("speaking");status("Gotowa do rozmowy");};
 utterance.onerror=()=>{setVisual("");chatAvatarStrip?.classList.remove("speaking");status("Nie udało się odtworzyć głosu. Odpowiedź pozostaje widoczna.");};
 speechSynthesis.speak(utterance);
}
window.WNAvatarSpeak = speak;
window.WNAvatarStopSpeaking = () => { if(window.speechSynthesis) speechSynthesis.cancel(); chatAvatarStrip?.classList.remove("speaking"); setVisual(""); };
async function request(url,body){
 const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||"Błąd serwera "+response.status);
 return data;
}
async function submit(text){
 text=String(text||"").trim();if(!text)return;
 const command=/^pupun\b[,:\s-]*/i.test(text);
 const prompt=command
 ? "Użytkownik uruchomił tryb polecenia hasłem Pupun. Potraktuj dalszą treść jako konkretne polecenie. Wykonaj wszystko, co możesz zrobić w ramach tej aplikacji i dostępnych uprawnień. Jeśli zadanie wymaga dostępu do zewnętrznego konta, wysłania, publikacji, zakupu, płatności, usunięcia lub innego nieodwracalnego działania, przygotuj je i poproś o osobną zgodę. Nie twierdź, że wykonałeś czynność, której nie wykonałeś. Polecenie: "+text.replace(/^pupun\b[,:\s-]*/i,"")
 : text;
 const userItem={role:"user",content:text};avatarHistory.push(userItem);saveAvatarHistory();renderAvatarHistory();
  status(command?"Tryb Pupun — analiza polecenia":"Przetwarzanie wiadomości…");send.disabled=true;mic.disabled=true;
  try{
   const data=await request("/api/chat",{role:"brain",message:prompt,history:avatarHistory.slice(0,-1).slice(-12),conversationId:avatarConversationId,context:window.WNProjectContext?.()||""});
   const answer=String(data.answer||"Brak odpowiedzi.");avatarHistory.push({role:"assistant",content:answer});saveAvatarHistory();renderAvatarHistory();speak(answer);
  }
  catch(error){const index=avatarHistory.indexOf(userItem);if(index!==-1)avatarHistory.splice(index,1);saveAvatarHistory();renderAvatarHistory();out.textContent+="\n\nNie udało się połączyć: "+error.message;status("Błąd połączenia");}
  finally{send.disabled=false;mic.disabled=false;}
}
send.addEventListener("click",()=>submit(input.value));
input.addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();submit(input.value);}});
function stopTracks(){if(microphoneStream){microphoneStream.getTracks().forEach(track=>track.stop());microphoneStream=null;}}
async function transcribe(blob,mime){
 status("Przesyłam nagranie do rozpoznania mowy…");mic.disabled=true;
 try{
  const response=await fetch("/api/transcribe",{method:"POST",headers:{"Content-Type":mime},body:blob});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||"Transkrypcja nie powiodła się (HTTP "+response.status+").");
  const transcript=String(data.text||"").trim();
  if(!transcript)throw new Error("Nie rozpoznano słów. Spróbuj mówić bliżej mikrofonu.");
  input.value=transcript;out.textContent="Rozpoznano: "+transcript;await submit(transcript);
 }catch(error){status("Mikrofon: "+error.message);out.textContent=error.message;}
 finally{mic.disabled=false;}
}
async function startRecording(){
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
  status("Nagrywanie niedostępne w tej przeglądarce. Otwórz aplikację przez HTTPS w Chrome lub wpisz wiadomość.");
  return;
 }
 try{
  cancelRecording=false;
  microphoneStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  const candidates=["audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus","audio/mp4"];
  const mimeType=candidates.find(type=>MediaRecorder.isTypeSupported(type))||"";
  mediaRecorder=new MediaRecorder(microphoneStream,mimeType?{mimeType}:undefined);
  audioChunks=[];mediaRecorder.ondataavailable=event=>{if(event.data?.size)audioChunks.push(event.data);};
  mediaRecorder.onerror=event=>{status("Błąd nagrywania: "+(event.error?.message||"nieznany błąd"));stopTracks();};
  mediaRecorder.onstop=async()=>{
   const blob=new Blob(audioChunks,{type:mediaRecorder?.mimeType||mimeType||"audio/webm"});
   const type=blob.type||mimeType||"audio/webm";audioChunks=[];mediaRecorder=null;stopTracks();
   mic.textContent="🎙️ Rozpocznij nagrywanie";setVisual("");
   if(cancelRecording){status("Nagrywanie anulowane.");return;}
   if(blob.size<1200){status("Nagranie jest zbyt krótkie. Spróbuj ponownie.");return;}
   await transcribe(blob,type);
  };
  mediaRecorder.start(250);mic.textContent="Zakończ nagrywanie";setVisual("listening");status("Słucham — mów naturalnie. Zakończ nagrywanie po wypowiedzi.");
  recordingTimer=window.setTimeout(()=>{if(mediaRecorder?.state==="recording")stopRecording(true);},30000);
 }catch(error){
  stopTracks();setVisual("");
  const message=error.name==="NotAllowedError"?"Brak zgody na mikrofon. Zezwól aplikacji na dostęp do mikrofonu w ustawieniach przeglądarki.":error.name==="NotFoundError"?"Nie znaleziono mikrofonu w urządzeniu.":error.message;
  status("Nie można uruchomić mikrofonu: "+message);
 }
}
function stopRecording(transcribeAudio){
 if(recordingTimer)clearTimeout(recordingTimer);recordingTimer=null;
 if(!mediaRecorder)return;
 cancelRecording=!transcribeAudio;
 if(mediaRecorder.state!=="inactive")mediaRecorder.stop();
}
mic.addEventListener("click",()=>{if(mediaRecorder?.state==="recording")stopRecording(true);else startRecording();});
$("#avatarStop").addEventListener("click",()=>{stopRecording(false);if(window.speechSynthesis)speechSynthesis.cancel();setVisual("");status("Zatrzymano.");});
correct.addEventListener("click",async()=>{
 const raw=input.value.trim();if(!raw){out.textContent="Najpierw wpisz tekst do poprawienia.";return;}
 correct.disabled=true;out.textContent="Poprawiam pisownię i styl…";
 try{const data=await request("/api/chat",{role:"brain",message:"Popraw poniższy tekst pod względem ortografii, interpunkcji, gramatyki i naturalności. Zachowaj dokładnie sens, ton, nazwy własne i liczby. Zwróć wyłącznie poprawioną wersję, bez komentarza:\n"+raw,history:[]});input.value=data.answer;out.textContent="Tekst poprawiony. Sprawdź go przed wysłaniem.";}
 catch(error){out.textContent="Nie udało się poprawić tekstu: "+error.message;}
 finally{correct.disabled=false;}
});
lessonButton?.addEventListener("click",async()=>{
 const topic=$("#learnTopic").value.trim();if(!topic){lessonOut.textContent="Wpisz temat lekcji.";return;}
 lessonButton.disabled=true;lessonOut.textContent="Przygotowuję lekcję…";
 try{const data=await request("/api/language-lesson",{language:$("#learnLanguage").value,level:$("#learnLevel").value,topic});lastLesson=data.answer;lessonOut.textContent=data.answer;speak(data.answer);}
 catch(error){lessonOut.textContent="Nie udało się przygotować lekcji: "+error.message;}
 finally{lessonButton.disabled=false;}
});
saveLesson?.addEventListener("click",()=>{
 if(!lastLesson){lessonOut.textContent="Najpierw przygotuj lekcję.";return;}
 try{const key="wn_language_notes_v1",items=JSON.parse(localStorage.getItem(key)||"[]");items.unshift({date:new Date().toISOString(),language:$("#learnLanguage").value,level:$("#learnLevel").value,topic:$("#learnTopic").value,content:lastLesson});localStorage.setItem(key,JSON.stringify(items.slice(0,30)));lessonOut.textContent+="\n\nZapisano lekcję lokalnie na tym urządzeniu.";}
 catch{lessonOut.textContent+="\nNie udało się zapisać notatki.";}
});
function stopAmbient(){if(!ambient)return;try{oscillators.forEach(oscillator=>{try{oscillator.stop();}catch{}});ambient.close();}catch{}ambient=null;ambientMaster=null;oscillators=[];$("#ambientToggle").textContent="♫ Włącz muzykę tła";}
function startAmbient(){
 const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio){status("Audio niedostępne w tej przeglądarce.");return;}
 ambient=new Audio();ambientMaster=ambient.createGain();ambientMaster.gain.value=Number($("#ambientVolume").value||.035);ambientMaster.connect(ambient.destination);
 [110,164.81,220,329.63].forEach((frequency,index)=>{const oscillator=ambient.createOscillator(),gain=ambient.createGain();oscillator.type=index%2?"sine":"triangle";oscillator.frequency.value=frequency;gain.gain.value=[.18,.10,.08,.035][index];oscillator.connect(gain);gain.connect(ambientMaster);oscillator.start();oscillators.push(oscillator);});
 $("#ambientToggle").textContent="♫ Wyłącz muzykę tła";status("Włączono spokojne tło dźwiękowe.");
}
$("#ambientToggle").addEventListener("click",()=>ambient?stopAmbient():startAmbient());
$("#ambientVolume").addEventListener("input",event=>{if(ambientMaster)ambientMaster.gain.setTargetAtTime(Number(event.target.value),ambient.currentTime,.08);});
renderAvatarHistory();restoreAvatarConversation();
 window.addEventListener("pagehide",()=>{stopRecording(false);stopTracks();stopAmbient();});
})();