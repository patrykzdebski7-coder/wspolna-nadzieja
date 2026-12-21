(() => {
  const app = document.getElementById("app");

  app.innerHTML = `
    <header>
      <h1>Wspólna Nadzieja</h1>
      <p>Miejsce wspólnego myślenia</p>
    </header>

    <nav>
      <button data-tab="brain">Mózg</button>
      <button data-tab="advisor">Doradca</button>
      <button data-tab="debate">Debata</button>
    </nav>

    <main>
      <h2 id="panelTitle">Mózg Wspólnej Nadziei</h2>
      <div id="output" style="min-height:200px;padding:12px;background:#eee;color:#111;overflow:auto"></div>

      <section id="chatPanel">
        <textarea id="message" placeholder="Napisz wiadomość..." rows="3"></textarea>
        <button id="send">Wyślij</button>
      </section>

      <section id="debatePanel" hidden>
        <textarea id="topic" placeholder="Wpisz temat debaty..." rows="3"></textarea>
        <button id="startDebate">Rozpocznij debatę</button>
      </section>
    </main>
  `;

  let role = "brain";
  let history = [];

  const output = document.getElementById("output");
  const message = document.getElementById("message");
  const chatPanel = document.getElementById("chatPanel");
  const debatePanel = document.getElementById("debatePanel");
  const title = document.getElementById("panelTitle");

  document.querySelectorAll("[data-tab]").forEach(button => {
    button.addEventListener("click", () => {
      role = button.dataset.tab;

      chatPanel.hidden = role === "debate";
      debatePanel.hidden = role !== "debate";

      title.textContent = {
        brain: "Mózg Wspólnej Nadziei",
        advisor: "Doradca Wspólnej Nadziei",
        debate: "Debata"
      }[role];

      output.textContent = "";
    });
  });

  document.getElementById("send").addEventListener("click", async () => {
    const text = message.value.trim();
    if (!text) return;

    output.textContent += "\n\nTY: " + text;
    message.value = "";

    const button = document.getElementById("send");
    button.disabled = true;
    button.textContent = "Mózg myśli...";

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          message: text,
          history
        })
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Błąd serwera");

      output.textContent += "\n\n" +
        (role === "brain" ? "MÓZG: " : "DORADCA: ") +
        data.answer;

      history.push(
        { role: "user", content: text },
        { role: "assistant", content: data.answer }
      );

      history = history.slice(-12);

    } catch (error) {
      output.textContent += "\n\nBŁĄD: " + error.message;
    } finally {
      button.disabled = false;
      button.textContent = "Wyślij";
    }
  });

  document.getElementById("startDebate").addEventListener("click", async () => {
    const topic = document.getElementById("topic").value.trim();
    if (!topic) return;

    output.textContent = "Mózg i Doradca przygotowują debatę...";

    try {
      const response = await fetch("/api/debate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic })
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Błąd debaty");

      output.textContent =
        "MÓZG:\n" + data.brain +
        "\n\nDORADCA:\n" + data.advisor;

    } catch (error) {
      output.textContent = "BŁĄD: " + error.message;
    }
  });
})();
