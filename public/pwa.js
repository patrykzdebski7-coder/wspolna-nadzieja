(() => {
  "use strict";
  const button = document.getElementById("installApp");
  const status = document.getElementById("installAppStatus");
  if (!button || !status) return;
  let installPrompt = null;
  const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  function showInstalled() {
    button.hidden = true;
    status.textContent = "Aplikacja jest zainstalowana. Otwieraj ją z ikony na ekranie telefonu.";
  }
  if (isStandalone()) showInstalled();
  window.addEventListener("appinstalled", showInstalled);
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    button.hidden = false;
    status.textContent = "Instalacja dostępna — dodaj aplikację jednym kliknięciem.";
  });
  button.addEventListener("click", async () => {
    if (isStandalone()) return showInstalled();
    if (installPrompt) {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      installPrompt = null;
      if (choice?.outcome === "accepted") {
        status.textContent = "Instalacja rozpoczęta. Ikona pojawi się na ekranie telefonu.";
      } else {
        status.textContent = "Instalację można uruchomić później. Aplikacja nadal działa w Chrome.";
      }
      return;
    }
    status.textContent = /iPhone|iPad|iPod/i.test(navigator.userAgent)
      ? "W Safari wybierz Udostępnij, a następnie Dodaj do ekranu początkowego."
      : "W Chrome dotknij menu ⋮ i wybierz „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”.";
  });
  if (!isStandalone() && !("onbeforeinstallprompt" in window)) {
    status.textContent = "W Chrome otwórz menu ⋮ i wybierz „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”.";
  }
})();
