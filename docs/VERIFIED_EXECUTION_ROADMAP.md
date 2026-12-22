# Wspólna Nadzieja — zweryfikowany plan wykonawczy

**Stan na:** 2026-12-22  
**Repozytorium:** `patrykzdebski7-coder/wspolna-nadzieja`  
**Punkt odniesienia:** `main` — `aba0f5634a8fbd3b8ec660f0432111a92ed34d59`

Ten dokument opisuje stan repozytorium i następne kroki. Testy CI nie dowodzą działania na produkcji.

## 1. Potwierdzony etap

Scalone PR-y:
- **#46** — lease fencing zadań Agenta: unikalny token, heartbeat sprawdzający token, atomowe zakończenie i obsługa porażki.
- **#47–#48** — poprawna tożsamość Doradcy i routing etapów debaty według roli.
- **#49** — ochrona przed nadpisaniem lokalnej historii przez spóźnione odtworzenie serwerowe.
- **#50–#51** — trwała pamięć z decyzją właściciela; do kontekstu trafia tylko wiedza oznaczona jako `verified`.
- **#52** — test PostgreSQL pełnego zapisu i odtworzenia rozmowy.
- **#54** — roadmapa i zasady raportowania.
- **#55** — testy PostgreSQL finalizacji zadania Agenta, utraty lease, rollbacku i atomowej porażki.
- **#56** — aktualizacja statusu po scaleniu rdzenia.
- **#57** — mapa zweryfikowanych punktów wejścia aplikacji w kontekście Mózgu i Doradcy; wersja wiedzy v10 i testy regresyjne.
- **#58** — fail-closed harmonogram: invalid/future timestamps blokują kolejną analizę; wspólna kontrola interwału 24 h i testy.
- **#60** — aktualizacja statusu i roadmapy po #57/#58.
- **#61** — rejestr twierdzeń ze źródłami, historią statusów i transakcyjnym audytem; `supported` nie jest `verified`.
- **#64** — token-protected endpoint dla przyszłego harmonogramu; tylko analiza i zapis wewnętrzny, bez workflow/sekretów.
- **#65** — status/roadmapa po rejestrze wiedzy i API harmonogramu.
- **#66** — mobilny panel właściciela do przeglądu twierdzeń, źródeł, statusów i historii; testy oraz build APK PASS.
- **#67** — workflow Android publikuje GitHub Release tylko przy ręcznym `workflow_dispatch` na `main`.
- **#70** — panel Rady Agentów, opcjonalna rozszerzona wymiana argumentów i trwałe wątki wiadomości `reply_to`.
- **#68** — harmonogram autonomicznej nauki, scalony przez właściciela; kontrola 23:30 Europe/Warsaw, token Bearer, wywołuje wyłącznie analizę #64.
- **#71** — aktualizacja statusu po dialogu agentów.
- Wcześniejszy PR #40 również jest w historii `main`.

PR #19, #20, #21, #27, #29, #31, #34, #36, #39, #42, #43, #45, #53 i #63 zamknięto jako zastąpione lub nieaktualne. PR #68 został scalony przez właściciela; wykonanie zależy od sekretu i ustawienia Agenta.

## 2. Kontrole i granice dowodów

- CI ma usługę PostgreSQL 16 i zmienną `TEST_DATABASE_URL`.
- PR-y #46–#64, które zostały scalone, miały zaliczone wymagane testy przed scaleniem.
- PR #66: `test`, `syntax-and-tests`, `build` PASS.
- PR #67: `test`, `syntax-and-tests`, `build` PASS; `release` SKIPPED.
- PR #70: `test`, `syntax-and-tests`, `build` PASS; `release` SKIPPED.
- Po scaleniu #70: `audit-and-propose`, `test`, `build` PASS; `release` SKIPPED.
- Po scaleniu #68 i #71: najnowszy check-run `test` PASS.
- Nie potwierdzono jeszcze pierwszego wykonania harmonogramu; sekret może być nieobecny, a analiza może być wyłączona.
- Merge #66 uruchomił jeszcze poprzednią regułę publikacji i automatycznie utworzył debug Release `android-v1.0.233` z commita `48cd45dee6d2864c8f7bdf118a4b8fdde50f9feb`; nie był to deploy produkcji. Nowa reguła #67 wymaga ręcznego dispatch.
- Niepotwierdzone na hostingu: rzeczywiste wywołanie skonfigurowanego modelu, trwałość PostgreSQL na produkcji, pełne testy przeglądarkowe, Android/PWA i test obciążeniowy.
- Nie przedstawiać starszego APK jako najnowszego. Każdy APK musi mieć commit źródłowy, workflow i artefakt.

## 3. Następna kolejność

### Priorytet 1 — potwierdzić rdzeń
1. Odczytać końcowy status check-runs najnowszego `main`.
2. Uruchomić/zweryfikować pełny test integracyjny: UI → API → model → zapis → odtworzenie.
3. Sprawdzić zachowanie Agenta przy równoległych workerach, utracie lease i ponownym przejęciu zadania.
4. Sprawdzić, czy pamięć pending/unverified/rejected nie trafia do promptu oraz czy zatwierdzenie właściciela jest audytowane.

### Priorytet 2 — przejrzeć większe otwarte prace
- **#68** — workflow harmonogramu jest scalony przez właściciela. Monitorować pierwszy run i potwierdzić, czy sekret jest skonfigurowany; nie wyświetlać ani nie ujawniać jego wartości.
- **#12** — ocenić adaptacyjne tryby myślenia i laboratorium innowacji względem aktualnego UI/API; przenosić tylko nieobecne, bezpieczne funkcje.
- **#23** — ocenić diagnostykę Render i self-maintenance; zachować tylko odczyt i propozycje, bez autonomicznego deploy.
- **#24/#26/#30** — sprawdzić dokumentację komunikacji/mostu i zamknąć duplikaty po potwierdzeniu ich zakresu.
- **Android/PWA** — build APK w CI działa. Weryfikacja na fizycznym urządzeniu nadal BLOCKED; nie publikować GitHub Release bez ręcznego `workflow_dispatch` i decyzji właściciela.

### Priorytet 3 — użyteczność rejestru wiedzy
1. Mobilny panel przeglądu twierdzeń, źródeł i historii został dodany w #66.
2. Właściciel zmienia status z uzasadnieniem; `supported` nie jest automatycznie `verified`.
3. Następny krok: end-to-end test zapisu z panelu i potwierdzenie, że tylko `agent_memory.verification_status='verified'` trafia do promptu.

### Priorytet 4 — Rada Agentów i testy end-to-end
1. Panel Rady i opcjonalny dialog są już w main (#70); tryb podstawowy nadal używa 9 wywołań modelu, rozszerzony 13.
2. Sprawdzić na urządzeniu Android, czy Rada Agentów, historia wiadomości i `reply_to` działają end-to-end.
3. Zmierzyć rzeczywistą latencję i zużycie tokenów w obu trybach, bez włączania rozszerzonego trybu domyślnie.

### Priorytet 5 — pełne testy end-to-end
Osobno oznaczać PASS / FAIL / BLOCKED dla:
- czatu Mózgu i Doradcy;
- historii rozmów i pamięci;
- zadań Agenta i panelu Agenta;
- modułów i zakładek aplikacji;
- mikrofonu, transkrypcji, głosu i awatara;
- PWA, Androida i instalatora APK.

## 4. Szybkość bez obniżania jakości

- Jedna główna AI koordynuje kolejność; dodatkowe role tylko wtedy, gdy dają niezależną, mierzalną kontrolę.
- Małe, odwracalne zmiany na osobnych gałęziach i PR.
- Nie dublować otwartych zmian ani nie pracować równolegle nad tymi samymi plikami.
- Każda poprawka ma test regresyjny i sprawdzony CI, gdy to możliwe.
- Utrwalać tylko zweryfikowane wnioski, z pochodzeniem i statusem wiarygodności.
- Priorytetem jest sprawność end-to-end, nie liczba commitów czy agentów.

## 5. Granice uprawnień

- Rutynowe poprawki, testy i PR-y na gałęziach roboczych są dozwolone.
- Nie wdrażać produkcji, nie zmieniać sekretów ani nie wykonywać nieodwracalnych działań bez osobnej, wyraźnej zgody.
- Nie używać rzeczywistych danych użytkownika w testach.
- Nie ujawniać sekretów.
- Nie twierdzić, że test CI potwierdza produkcję.

## 6. Format raportu

1. **Wykonano:** pliki, commit i PR.
2. **Testy:** PASS / FAIL / BLOCKED i identyfikatory workflow.
3. **Ryzyka:** zależności i niepotwierdzone elementy.
4. **Następny krok:** jedna najważniejsza czynność.

---
**Cel:** niezawodny czat, zadania Agenta i pamięć, a następnie pełna weryfikacja aplikacji na Androidzie i PWA. Nie utożsamiać zapisu wiedzy z trenowaniem modelu.
