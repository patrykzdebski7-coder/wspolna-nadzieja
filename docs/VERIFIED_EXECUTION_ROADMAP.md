# Wspólna Nadzieja — zweryfikowany plan wykonawczy

**Stan na:** 2026-12-22  
**Repozytorium:** `patrykzdebski7-coder/wspolna-nadzieja`  
**Punkt odniesienia:** `main` — `8c32c85e00d9c9a052ec7eff98013a19b221aa07`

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
- Wcześniejszy PR #40 również jest w historii `main`.

PR #19, #20, #21, #27, #29, #31, #34, #39, #42, #43, #45 i #53 zamknięto jako zastąpione lub nieaktualne po sprawdzeniu diffów. PR #36 pozostaje otwarty jako osobny workflow, ale nie został scalony; endpoint jest już w main przez #64. Workflow nie jest aktywny, a sekretów nie konfigurowano.

## 2. Kontrole i granice dowodów

- CI ma usługę PostgreSQL 16 i zmienną `TEST_DATABASE_URL`.
- PR-y #46–#64, które zostały scalone, miały zaliczone wymagane testy przed scaleniem.
- Najnowszy commit `main` po scaleniu #64: check-runs po scaleniu są w kolejce; nie deklarować PASS, dopóki się nie zakończą.
- Niepotwierdzone na hostingu: rzeczywiste wywołanie skonfigurowanego modelu, trwałość PostgreSQL na produkcji, pełne testy przeglądarkowe, Android/PWA i test obciążeniowy.
- Nie przedstawiać starszego APK jako najnowszego. Każdy APK musi mieć commit źródłowy, workflow i artefakt.

## 3. Następna kolejność

### Priorytet 1 — potwierdzić rdzeń
1. Odczytać końcowy status check-runs najnowszego `main`.
2. Uruchomić/zweryfikować pełny test integracyjny: UI → API → model → zapis → odtworzenie.
3. Sprawdzić zachowanie Agenta przy równoległych workerach, utracie lease i ponownym przejęciu zadania.
4. Sprawdzić, czy pamięć pending/unverified/rejected nie trafia do promptu oraz czy zatwierdzenie właściciela jest audytowane.

### Priorytet 2 — przejrzeć większe otwarte prace
- **#36** — endpoint harmonogramu jest już gotowy (#64), ale workflow codzienny pozostaje nieaktywny. Przed scaleniem workflow potrzebna jest osobna decyzja o uruchamianiu codziennych wywołań modelu i sprawdzenie, czy sekrety nie są już skonfigurowane.
- **#12** — ocenić adaptacyjne tryby myślenia i laboratorium innowacji względem aktualnego UI/API; przenosić tylko nieobecne, bezpieczne funkcje.
- **#23** — ocenić diagnostykę Render i self-maintenance; zachować tylko odczyt i propozycje, bez autonomicznego deploy.
- **#24/#26/#30** — sprawdzić dokumentację komunikacji/mostu i zamknąć duplikaty po potwierdzeniu ich zakresu.
- **Android/PWA** — osobny build i test na urządzeniu; nie uruchamiać workflow publikującego Release bez osobnej zgody.

### Priorytet 3 — użyteczność rejestru wiedzy
1. Dodać mobilny panel przeglądu twierdzeń, źródeł i historii.
2. Pozwolić właścicielowi zmieniać status z uzasadnieniem; nie promować `supported` automatycznie do `verified`.
3. Testować, że tylko `agent_memory.verification_status='verified'` trafia do promptu.

### Priorytet 4 — pełne testy end-to-end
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
