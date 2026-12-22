WSPÓLNA NADZIEJA — instrukcja projektu
=====================================

Aplikacja Node.js 20+ / Express z interfejsem PWA.
Aktywne moduły: Mózg, Doradca, Debata, Studio, Zarobek AI, analiza piłkarska i raporty.
Backend korzysta z Groq API. Domyślny model: openai/gpt-oss-120b.
Klucz GROQ_API_KEY pozostaje wyłącznie po stronie serwera.

Konfiguracja hostingu:
- GROQ_API_KEY — wymagany sekret.
- GROQ_MODEL — opcjonalna nazwa modelu; stara wartość llama-3.3-70b-versatile jest ignorowana.
- DATABASE_URL — PostgreSQL dla trwałej historii.
- DATABASE_SSL — opcjonalnie false tylko dla zaufanego połączenia bez TLS.

Uruchomienie: npm install, ustaw GROQ_API_KEY, następnie npm start.

Testy bez kosztów modelu: npm test.
Testy sprawdzają składnię JS, uruchomienie serwera, endpointy walidacji, health, zasoby statyczne, nagłówki i zachowanie bez bazy. Używają fikcyjnego klucza i nie wykonują zapytań do Groq.

Ograniczenia:
- Bez DATABASE_URL historia serwerowa nie jest trwała; frontend przechowuje historię lokalnie.
- Moduły analityczne nie pobierają automatycznie aktualnych ofert ani danych meczowych.
- Studio tworzy lokalne rysunki PNG i animacje WebM z klatek; nie generuje obrazów/wideo przez zewnętrzny model.
- Limit zapytań jest pamięciowy i per instancja.
- Rzeczywiste testy Groq i PostgreSQL trzeba wykonać osobno na hostingu z prawdziwymi sekretami.
