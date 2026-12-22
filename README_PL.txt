WSPÓLNA NADZIEJA — instrukcja projektu
=====================================

Aplikacja Node.js + Express z interfejsem PWA.
Moduły dostępne w obecnym wydaniu:
- Mózg — główna rola AI
- Doradca — niezależna rola konsultacyjna
- Debata — dwie role AI analizujące temat

Wymagania:
- Node.js 20 lub nowszy
- Zmienne środowiskowe GROQ_API_KEY oraz opcjonalnie GROQ_MODEL
- PostgreSQL przez DATABASE_URL (zalecane dla trwałej historii)

Uruchomienie:
1. npm install
2. Ustaw GROQ_API_KEY po stronie serwera.
3. Opcjonalnie ustaw DATABASE_URL.
4. npm start

Endpointy diagnostyczne: /status, /api/status, /health.
API: POST /api/chat, POST /api/debate, GET /api/conversations/:id.

Bezpieczeństwo:
- Klucz Groq musi pozostać wyłącznie w zmiennych środowiskowych hostingu.
- API ma podstawowe limitowanie zapytań per adres IP i nagłówki bezpieczeństwa.
- Limitowanie jest pamięciowe i działa osobno na każdej instancji; nie zastępuje WAF ani limitów po stronie dostawcy modelu.
- Nie udostępniaj publicznie identyfikatorów rozmów.
- Historia lokalna jest przechowywana w przeglądarce; trwała historia serwerowa wymaga poprawnie skonfigurowanego PostgreSQL.

PWA:
- manifest i ikona SVG znajdują się w public/.
- Service worker buforuje zasoby aplikacji, ale nigdy odpowiedzi /api/.

Uwaga: kod został poddany przeglądowi statycznemu. Przed uznaniem wdrożenia za produkcyjnie sprawne trzeba wykonać testy na Render z prawidłowymi sekretami i bazą danych.
