WSPÓLNA NADZIEJA 1.2 — STARTER
================================

To jest szkielet aplikacji PWA z dwiema rolami:
- Mózg: główna perspektywa AI
- Doradca: niezależna rola konsultacyjna
- Debata: naprzemienna rozmowa obu ról

WAŻNE
------
To nie jest wdrożona aplikacja ani działające połączenie z modelem.
Do uruchomienia backendu potrzebne będą konto hostingowe i klucz API Groq.
Nie wpisuj klucza API do plików publicznych ani nie wysyłaj go w czacie.

Pliki:
- server.js — backend Node.js, klucz API pobierany ze zmiennej środowiskowej GROQ_API_KEY
- public/ — interfejs PWA
- package.json — zależności i skrypt startowy

Uruchomienie lokalne (dla osoby z komputerem):
1. npm install
2. Ustaw zmienną GROQ_API_KEY po stronie serwera.
3. npm start
4. Otwórz http://localhost:3000

Hosting:
Projekt można wdrożyć na hostingu obsługującym Node.js, np. Render.
W panelu hostingu dodaj GROQ_API_KEY jako sekret/zmienną środowiskową.
Darmowe plany i limity usług mogą się zmieniać. Sprawdź aktualne warunki przed rejestracją.

PWA można dodać do ekranu głównego Androida po wdrożeniu pod adresem HTTPS.
