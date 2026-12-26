# WSPÓLNA NADZIEJA — trwały punkt wznowienia

Ostatnia aktualizacja: 2026-12-26 (Europe/Warsaw)
Repozytorium: https://github.com/patrykzdebski7-coder/wspolna-nadzieja
Gałąź produkcyjna: `main`
Aplikacja: https://wspolna-nadzieja.onrender.com

## Cel nadrzędny
Jedna aplikacja „Nadzieja AI” — nie osobne projekty. Kraina Nadziei, czat, Mózg, Doradca, Rada Agentów, awatar, pamięć, narzędzia i przyszłe moduły mają korzystać ze wspólnej architektury i danych. Użytkownik chce realnych, małych, regularnych wdrożeń, a nie samych planów i raportów.

## Sposób pracy
- Użytkownik jest początkujący technicznie i korzysta głównie z Androida; komunikaty po polsku, prosto i krótko.
- Nie wysyłać pustych statusów. Dostarczać działające funkcje, a krótkie testy traktować jako kontrolę bezpieczeństwa.
- Po każdej zmianie zapisać ten punkt wznowienia: co zmieniono, commit/PR, wynik CI, stan Render i następny konkretny krok.
- Nigdy nie twierdzić, że CI, deploy, backup lub test produkcyjny zakończył się sukcesem bez odczytanego potwierdzenia.
- Nie wykonywać ryzykownych migracji, nie usuwać danych i nie ujawniać sekretów.
- Utrzymywać jedną wspólną aplikację; nie tworzyć równoległego produktu.

## Architektura i środowisko
- GitHub: `patrykzdebski7-coder/wspolna-nadzieja`
- Render workspace: `tea-dckkklflot8c73dm7rfg`
- Web service: `srv-dckli9eq1p3s73a94r0g`
- PostgreSQL: `dpg-dcku8nugekts73bllt4g-a`, baza `wspolna-nadzieja-db`
- Produkcyjny URL: https://wspolna-nadzieja.onrender.com
- Baza Free ma termin wygaśnięcia 2027-01-21. Kopia zapasowa i odtworzenie NIE są potwierdzone. To pilny obowiązek operacyjny.
- Nie dodawać publicznego dostępu `0.0.0.0/0`; lista IP dla administracyjnego dostępu MCP była pusta. Aplikacja używa wewnętrznego URL DB.

## Ostatni potwierdzony zakres funkcji w main
- Kraina Nadziei jako ekran startowy w tej samej aplikacji; mapa 2D, ruch na urządzeniu mobilnym, strefy i awatar.
- Czat Mózgu/Doradcy przez `POST /api/chat`, tryby quick/balanced/deep/creative, historia rozmowy, archiwum lokalne, eksport TXT.
- Rozmowy zapisywane przez backend do tabeli PostgreSQL `conversations`; endpoint `GET /api/conversations/:id` odczytuje historię po ID.
- Mózg ładuje kontekst pamięci projektu przez `loadProjectMemory` oraz kontekst repozytorium przez `buildRepositoryContext` dla zapytań technicznych.
- Awatar rozmawia z Mózgiem przez wspólny endpoint.
- Rada Agentów, rejestr wiedzy i inne moduły istnieją w repozytorium; przed ich zmianą czytać aktualny kod i testy.

## Ostatnie zmiany czatu — 2026-12-26
1. Commit `ed5e1108f5b688ae92353908c12708553a051d06`: backend wybiera zapis z PostgreSQL, gdy jego historia jest co najmniej tak długa jak historia klienta. Cel: nie nadpisywać pełniejszej historii pustą/uciętą kopią lokalną.
2. Commit `dc7cb98e68ad3a4ca0afb6ffbc3f81f0a5cc45f2`: przywracanie archiwum próbuje pobrać historię z `GET /api/conversations/:id`.
3. Commit `2bb8c2d3339aece84f1a5f03c386ab6875165294`: zabezpieczenie asynchronicznego przywracania przed zmianą zakładki/roli w trakcie pobierania.
4. Stan wdrożenia tych commitów wymaga odczytu `list_deploys/get_deploy`; nie zakładać, że produkcja jest już na najnowszym commicie.
5. Frontend ma `restoreServerHistory()` uruchamiane przy starcie, ale przywraca tylko aktywne ID zapisane w localStorage dla ról brain/advisor. Lista archiwów jest przechowywana wyłącznie w localStorage. Na nowym urządzeniu lub po wyczyszczeniu danych przeglądarki rozmowy mogą być niewidoczne mimo istnienia rekordów PostgreSQL.
6. Nowa rozmowa otrzymuje nowe ID i pustą historię — to prawidłowe zachowanie interfejsu. Wspólna pamięć projektu jest osobnym mechanizmem; nie wolno utożsamiać jej z historią konkretnego czatu.

## Najważniejsze problemy do rozwiązania
1. **Trwała lista rozmów:** archiwum jest lokalne, więc brak odzyskiwania listy na innym urządzeniu. Zaprojektować bezpieczne odzyskiwanie bez publicznego ujawnienia wszystkich identyfikatorów rozmów. Nie dodawać globalnego listowania bez tożsamości/użytkownika.
2. **Pamięć ciągłości projektu:** utrzymywać osobny, zwięzły i datowany punkt wznowienia (ten plik) oraz przenieść istotne decyzje do istniejącej zweryfikowanej pamięci projektu. Mózg powinien odróżniać pamięć projektu od historii nowej rozmowy.
3. **Pewność zapisu:** UI ma wyraźnie odróżniać zapis lokalny od potwierdzonego zapisu PostgreSQL; po błędzie DB nie sugerować, że dane są bezpieczne na serwerze.
4. **Kopie zapasowe:** przed 2027-01-21 wykonać i zweryfikować pełny backup PostgreSQL oraz próbę odtworzenia; dopiero potem migracja/zmiana planu.
5. **Wdrożenia:** sprawdzać kolejkę deployów, finalny status i logi; nie utożsamiać kolejki z wdrożeniem Live.

## Następny konkretny krok
Dokończyć stabilizację czatu: sprawdzić, czy ostatnie commity są Live, następnie zaprojektować bezpieczne odzyskiwanie archiwum i poprawić komunikaty statusu zapisu. Równolegle przygotować procedurę kopii PostgreSQL. Każdy wykonany krok dopisać do tego pliku z datą i SHA.


## Aktualizacja wykonawcza — 2026-12-26 18:43
- Wykryto istotny błąd procesu: produkcyjny frontend ładuje `/public/app.js`, a nie główny `app.js`. Wcześniejsze zmiany archiwizacji wykonane tylko w pliku głównym nie zmieniały aktywnego interfejsu. Od teraz frontend produkcyjny sprawdzać w `public/`.
- Poprawiono właściwy `public/app.js`: przy starcie lokalna historia jest odświeżana z PostgreSQL także wtedy, gdy liczba wiadomości jest taka sama (wcześniej warunek wymagał większej liczby i mógł zachować nieaktualną kopię). Przywracanie nadal chroni wiadomości wpisane w trakcie żądania i sprawdza rolę.
- Zwiększono wersję pamięci podręcznej Service Workera z v19 do v20, aby telefony pobrały świeży frontend.
- Commit frontend: `7b725d996eb6f718efcb17b12dd28222b2d3a713`.
- Commit cache PWA: `da2835be8fb3eb18a5a595b690626a9ebce9d33d`.
- Deploy dla dokumentacji `ff42675` potwierdzony jako `live`. Deploy frontendu `7b725d9` był jeszcze `build_in_progress`, a deploy cache `da2835b` `queued` podczas ostatniego odczytu; sprawdzić ponownie przed oznaczeniem jako live.
- Uwaga: główny `app.js` nie jest aktualnie plikiem używanym przez `public/index.html`; nie traktować zmian tylko w nim jako poprawki UI.
