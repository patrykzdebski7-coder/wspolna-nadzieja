# Nadzieja AI — plan doprowadzenia produktu do kompletności

Stan odniesienia: 2026-12-26. Repozytorium: `patrykzdebski7-coder/wspolna-nadzieja`. Bieżąca gałąź prac: `feat/kraina-otwartego-swiata`, PR #136. Dokument jest planem i rejestrem kryteriów, a nie deklaracją ukończenia funkcji.

## Zasada produktu

Jedna aplikacja web/PWA/Android, jeden backend, jedna tożsamość użytkownika i spójny model danych. Świat z Pupun, Mózg, Doradca, agenci, pamięć, baza wiedzy, debaty, studio i narzędzia mają współdzielić kontekst oraz uprawnienia. Nie tworzyć osobnych, konkurencyjnych aplikacji ani dublować pamięci.

## Stan potwierdzony w kodzie (nie jest to jeszcze test akceptacyjny produkcji)

- Backend Node.js/Express, PostgreSQL, model AI przez skonfigurowanego dostawcę, frontend responsywny i konfiguracja Capacitor/Android.
- Rozmowy Mózgu/Doradcy mają identyfikatory i endpoint odczytu `GET /api/conversations/:id`; `POST /api/chat` odczytuje oraz zapisuje historię i zwraca jawne `database`.
- Kraina Nadziei ma pięć lokacji, ruch, odkrywanie, zapis postępu w przeglądarce i panel Pupun.
- Pupun wysyła zapytania do istniejącego `POST /api/chat`, zachowuje identyfikator rozmowy i odtwarza historię przez `GET /api/conversations/:id`. Status zapisu jest uzależniony od potwierdzenia serwera.
- Backend ma pamięć projektu i pamięć agentów, wyszukiwanie wiedzy ze statusem i źródłami, rejestr twierdzeń z audytem oraz endpointy do zatwierdzania/odrzucania.
- Backend ma zadania agentów, kolejkę/worker, przegląd Rady, badania i metryki.
- Samonaprawa jest przepływem propozycja → walidacja → oczekująca akceptacja właściciela → osobna gałąź/PR. Nie jest nieograniczoną samomodyfikacją produkcji.
- Panel Agenta zawiera ustawienia, zadania, pamięć, rejestr wiedzy, audyt i samonaprawę. Dostęp wymaga OWNER_ACCESS_TOKEN.

## Etapy ukończenia

### Etap A — niezawodny rdzeń i jedna pamięć
- [x] Trwały zapis rozmów po stronie serwera i potwierdzenie `database`.
- [x] Endpoint odczytu historii rozmowy.
- [x] Odtwarzanie historii Pupun po ponownym wejściu do świata (kod w gałęzi).
- [ ] Dodać test regresyjny odtwarzania historii Pupun (commit 7c81b258; oczekuje na CI).
- [ ] Ujednolicić identyfikator użytkownika/sesji dla czatu, Pupun, projektów i agentów; ustalić bezpieczną autoryzację i prywatność.
- [ ] Przetestować zachowanie przy braku bazy, timeoutach, błędach dostawcy AI, odświeżeniu i dwóch urządzeniach.

### Etap B — wiedza i uczenie oparte na dowodach
- [x] Rejestr wiedzy z twierdzeniami, źródłami, statusem, historią zmian i audytem.
- [x] Pamięć projektu włączana jako kontekst Mózgu.
- [ ] Sprawdzić UI end-to-end dla dodawania twierdzeń, filtrowania, weryfikacji, odrzucania i korekty.
- [ ] Wprowadzić jawne rozdzielenie faktu, hipotezy, decyzji, preferencji i wyniku testu.
- [ ] Wyszukiwanie semantyczne/RAG z cytowaniem źródeł i wersją indeksu; bez automatycznego awansowania treści modelu do wiedzy potwierdzonej.
- [ ] Cykl uczenia: zadanie → źródła → test praktyczny → niezależna recenzja → zatwierdzenie → zapis z pochodzeniem.

### Etap C — agenci i wykonywanie poleceń
- [x] Zadania agentów z akceptacją, kolejką, metrykami, audytem i odzyskiwaniem zadań.
- [x] Rada agentów z odrębnymi rolami/instrukcjami.
- [ ] Zweryfikować, które polecenia mogą być wykonywane automatycznie, które wymagają akceptacji i które są zabronione.
- [ ] Dodać idempotencję, limity, timeouty, ślad wykonania, anulowanie i czytelne wyniki zadań.
- [ ] Sprawdzić izolację zadań i odporność na prompt injection w pamięci, repozytorium i wynikach badań.

### Etap D — bezpieczne samodoskonalenie
- [x] Generator propozycji napraw i allowlista ścieżek.
- [x] Walidacja dokładnych fragmentów, testy i oddzielna akceptacja właściciela przed utworzeniem PR.
- [ ] Dopiąć pełny pipeline: migawka kodu → propozycja → testy w izolacji → recenzja sceptyka → PR → zatwierdzenie człowieka.
- [ ] Dodać możliwość wycofania zmiany i rejestr skutków po wdrożeniu.
- [ ] Żadnego automatycznego zapisu do `main`, produkcyjnej bazy, sekretów ani uprawnień bez jawnej zgody.

### Etap E — świat, UX i Android
- [x] Kraina Nadziei z pięcioma lokacjami, sterowaniem dotykowym i Pupun.
- [ ] Lokacje muszą uruchamiać realne funkcje, nie tylko zmieniać zakładki.
- [ ] Jeden spójny profil, nawigacja, historia, dostępność, obsługa błędów i stan offline.
- [ ] Testy na rzeczywistym Androidzie: instalacja, logowanie/klucz właściciela, rozmowa, pamięć, powrót do aplikacji, orientacja ekranu, sieć.
- [ ] Zbudowany APK musi odpowiadać temu samemu SHA co zielone testy.

### Etap F — wydanie i utrzymanie
- [ ] Wszystkie wymagane workflow zielone na jednym SHA.
- [ ] APK z artefaktem i kontrolą wersji.
- [ ] Backup i próba odtworzenia PostgreSQL oraz plików.
- [ ] Kontrola logów, limitów modelu, kosztów, błędów i zdrowia Render.
- [ ] Przegląd bezpieczeństwa i akceptacja właściciela.
- [ ] Dopiero potem merge i kontrolowany deploy; test smoke po wdrożeniu.

## Definicja „kompletna aplikacja”

Aplikacja może zostać nazwana gotową dopiero wtedy, gdy wszystkie kluczowe przepływy przechodzą test end-to-end na jednym wydaniu: rozmowa AI, trwała pamięć, wiedza ze źródłami, agenci, polecenia z kontrolą uprawnień, bezpieczna samonaprawa, świat/Pupun, Android i odtwarzanie danych. Zielone testy jednostkowe ani sam build APK nie wystarczają.

## Ograniczenia i uczciwe nazewnictwo

- Pamięć kontekstowa i baza wiedzy nie są tym samym co trening wag modelu.
- Kilka ról uruchomionych na tym samym modelu nie oznacza kilku niezależnych modeli.
- „Samonaprawa” oznacza przygotowanie, testowanie i publikację kontrolowanej poprawki, nie swobodną zmianę produkcji.
- „Samodzielne działanie” działa tylko wtedy, gdy serwer/worker jest uruchomiony, ma wymagane uprawnienia i dostęp do narzędzi.
- Nie oznaczać funkcji jako gotowej bez testu i dowodu.
