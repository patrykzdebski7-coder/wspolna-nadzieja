(() => {
  "use strict";
  const screen = document.getElementById("launchScreen");
  const enter = document.getElementById("launchEnter");
  const sound = document.getElementById("launchSound");
  if (!screen || !enter || !sound) return;
  let soundOn = false;
  let audioContext = null;
  let loopTimer = null;
  let activeNodes = [];

  function stopMusic() {
    if (loopTimer) window.clearInterval(loopTimer);
    loopTimer = null;
    for (const node of activeNodes) {
      try { node.stop(); } catch {}
      try { node.disconnect(); } catch {}
    }
    activeNodes = [];
    if (audioContext && audioContext.state !== "closed") audioContext.close().catch(() => {});
    audioContext = null;
  }

  function playPhrase() {
    if (!soundOn || !audioContext) return;
    const notes = [261.63, 329.63, 392, 523.25, 392, 329.63];
    const start = audioContext.currentTime + 0.04;
    notes.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      const at = start + index * 0.42;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.035, at + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.72);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.75);
      activeNodes.push(oscillator);
      oscillator.onended = () => {
        activeNodes = activeNodes.filter(node => node !== oscillator);
        oscillator.disconnect();
        gain.disconnect();
      };
    });
  }

  sound.addEventListener("click", async () => {
    soundOn = !soundOn;
    sound.setAttribute("aria-pressed", String(soundOn));
    sound.textContent = soundOn ? "♫ Delikatna muzyka: włączona" : "♫ Włącz delikatną muzykę";
    if (!soundOn) return stopMusic();
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error("Audio unavailable");
      audioContext = new Audio();
      await audioContext.resume();
      playPhrase();
      loopTimer = window.setInterval(playPhrase, 3100);
    } catch {
      soundOn = false;
      sound.textContent = "Dźwięk niedostępny na tym urządzeniu";
    }
  });

  enter.addEventListener("click", () => {
    if (soundOn) playPhrase();
    screen.classList.add("is-leaving");
    window.setTimeout(() => screen.remove(), 850);
  });

  window.addEventListener("pagehide", stopMusic, { once: true });
})();