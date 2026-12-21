const tabs = [...document.querySelectorAll("[data-tab]")];
let role = "brain";
const output = document.querySelector("#output");
const message = document.querySelector("#message");
const title = document.querySelector("#panelTitle");
const chatPanel = document.querySelector("#chatPanel");
const debatePanel = document.querySelector("#debatePanel");

tabs.forEach(btn => btn.addEventListener("click", () => {
  role = btn.dataset.tab;
  tabs.forEach(b => b.classList.toggle("active", b === btn));
  const debate = role === "debate";
  chatPanel.hidden = debate;
  debatePanel.hidden = !debate;
  title.textContent = role === "brain" ? "Mózg" : "Doradca";
}));

document.querySelector("#send").addEventListener("click", async () => {
  const text = message.value.trim();
  if (!text) return;
  output.textContent = "Myślę...";
  try {
    const r = await fetch("/api/chat", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({role,message:text})});
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Błąd");
    output.textContent = d.answer;
    message.value = "";
  } catch(e) { output.textContent = `Nie udało się połączyć: ${e.message}`; }
});

document.querySelector("#startDebate").addEventListener("click", async () => {
  const topic = document.querySelector("#topic").value.trim();
  const out = document.querySelector("#debateOutput");
  if (!topic) return;
  out.textContent = "Mózg i Doradca przygotowują stanowiska...";
  try {
    const r = await fetch("/api/debate", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({topic})});
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Błąd");
    out.innerHTML = "";
    for (const [heading, content] of [["Mózg",d.brain],["Doradca",d.advisor]]) {
      const box = document.createElement("article");
      box.className = "answer";
      const h = document.createElement("h3"); h.textContent = heading;
      const p = document.createElement("p"); p.textContent = content;
      box.append(h,p); out.append(box);
    }
    const note = document.createElement("p"); note.className="foot"; note.textContent=d.note; out.append(note);
  } catch(e) { out.textContent = `Nie udało się przeprowadzić debaty: ${e.message}`; }
});
