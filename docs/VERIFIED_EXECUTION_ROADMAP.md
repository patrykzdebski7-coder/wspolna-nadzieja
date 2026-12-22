# Wspólna Nadzieja — zweryfikowany plan wykonawczy

**Stan na:** 2026-12-22  
**Repozytorium:** `patrykzdebski7-coder/wspolna-nadzieja`  
**Punkt odniesienia:** `main` — `44cc7d3d79ff4ee39d64866b31e84c09b771d285`

Ten dokument jest roboczą mapą wykonania. Nie oznacza, że funkcje działają na produkcji ani że otwarte PR-y zostały zatwierdzone.

## 1. Aktualny, potwierdzony etap

- PR #40 jest już scalony. Jego rezultat znajduje się w historii `main`; wcześniejszy status projektu sprzed tego merge jest nieaktualny.
- Ostatni odczytany commit `main` to `44cc7d3d79ff4ee39d64866b31e84c09b771d285`.
- Dla tego commita GitHub raportował zakończone powodzeniem check-runs `audit-and-propose` i `test`.
- W `.github/workflows/ci.yml` skonfigurowano PostgreSQL 16 jako usługę testową oraz `TEST_DATABASE_URL`.
- Główne elementy aplikacji obejmują Node.js/Express, PostgreSQL, frontend PWA i Android przez Capacitor.
- W `STATUS.txt` nadal wskazano jako niepotwierdzone na hostingu: rzeczywiste wywołania modelu, trwały zapis/odczyt PostgreSQL oraz pełne testy przeglądarkowe, Android/PWA i obciążeniowe.

## 2. Otwarte prace i zależności

Stan poniżej pochodzi z odczytu PR-ów i ich check-runs; przed każdą decyzją o integracji należy ponownie sprawdzić aktualny stan GitHuba.

| PR | Zakres | Odczytany stan | Zależność / decyzja |
|---|---|---|---|
| #46 | Ochrona przed spóźnionym zakończeniem zadania Agenta (lease fencing) | Otwarty; sprawdzone testy PASS | Najpierw przegląd poprawności i integracji |
| #53 | Test finalizacji zadania Agenta na PostgreSQL | Otwarty; test PASS | Gałąź bazuje na commicie PR #46 — traktować jako zależny, nie scalać niezależnie |
| #52 | Test end-to-end trwałości czatu w PostgreSQL | Otwarty; test i składnia PASS | Niezależny od #46 według odczytanej bazy |
| #51 | Wykluczenie wiedzy `pending_review` z kontekstu modelu | Otwarty; testy PASS | Przegląd logiki statusów i przypadków brzegowych |
| #50 | Trwała pamięć agentów z akceptacją właściciela | Otwarty; testy PASS | Sprawdzić audyt, pochodzenie wiedzy i brak automatycznej promocji |

PASS oznacza wyłącznie powodzenie wskazanych check-runs CI dla odczytanych commitów PR. Nie jest potwierdzeniem działania na hostingu.

## 3. Zatwierdzona kolejność wykonania

### Priorytet 1 — niezawodność zadań Agenta
1. Ponownie odczytać PR #46, diff, testy i aktualny stan gałęzi bazowej.
2. Zweryfikować, czy lease fencing uniemożliwia staremu workerowi nadpisanie wyniku nowszego wykonania.
3. Zweryfikować PR #53 jako test zależny od #46; utrzymać kolejność zależności i nie integrować go na niezgodnej bazie.
4. Dodać brakujące przypadki regresyjne tylko wtedy, gdy przegląd ujawni lukę.

**Kryterium ukończenia:** testy równoległych workerów, wygaśnięcia lease, ponownego przejęcia zadania i spóźnionego wyniku są deterministyczne.

### Priorytet 2 — trwałość czatu
1. Przejrzeć PR #52 i testy integracyjne.
2. Potwierdzić zapis, odczyt, izolację rozmów oraz zachowanie przy niedostępnej bazie.
3. Oddzielić testy z mockami od testów uruchamianych na prawdziwym PostgreSQL w CI.

**Kryterium ukończenia:** test integracyjny PostgreSQL potwierdza pełny cykl zapisu i odtworzenia historii; brak twierdzeń o produkcji bez testu środowiskowego.

### Priorytet 3 — bezpieczna pamięć i jakość wiedzy
1. Przejrzeć #51 i #50 razem, ponieważ dotyczą granicy między wiedzą roboczą a zatwierdzoną.
2. Sprawdzić, czy `pending_review` nigdy nie trafia do kontekstu jako fakt.
3. Zachować źródło, status weryfikacji, uzasadnienie zmiany statusu i historię audytu.
4. Nie zbierać danych osobowych ani przypadkowych danych „na zapas”; gromadzić tylko dane niezbędne do celu, z pochodzeniem i statusem wiarygodności.

**Kryterium ukończenia:** model dostaje wyłącznie dozwoloną, opisaną i odpowiednio zweryfikowaną wiedzę; zmiany statusu są audytowalne.

### Priorytet 4 — testy całej aplikacji
Po ustabilizowaniu trzech poprzednich obszarów uruchomić kontrolę przepływów:
- UI → API → model → odpowiedź → UI (czat Mózgu i Doradcy);
- zapis i odtworzenie historii;
- pamięć i projekty;
- zadania Agenta oraz panel Agenta;
- główne moduły frontendowe;
- mikrofon, transkrypcja, głos i awatar;
- PWA, Android i instalator APK.

Każdy przepływ oznaczyć osobno: PASS, FAIL albo BLOCKED, wraz z dowodem.

## 4. Szybkość pracy bez obniżania jakości

- Jedna główna osoba/AI koordynuje kolejność i podejmuje decyzje techniczne; nie uruchamiać dodatkowych agentów bez mierzalnej korzyści.
- Prowadzić małe, odwracalne zmiany na osobnych gałęziach i PR.
- Nie wykonywać równolegle zmian w tych samych plikach ani na zależnych gałęziach bez jawnej kolejności.
- Przed poprawką sprawdzić, czy podobna zmiana już istnieje w otwartym PR.
- Każda poprawka ma test regresyjny, gdy to możliwe, oraz wynik CI.
- Zapisywać zweryfikowane wnioski w repozytorium; nie przedstawiać hipotez jako faktów.
- Priorytetem jest sprawność end-to-end, nie liczba commitów ani liczba agentów.

## 5. Android i wydania

Workflow `.github/workflows/android-apk.yml` buduje APK dla zmian w `public/**`, `capacitor.config.json`, `package.json` lub samym workflow, a także na ręczne uruchomienie. Samo zielone CI backendu nie oznacza nowego APK.

Każdy raport APK musi zawierać commit źródłowy, identyfikator workflow, wynik builda i lokalizację artefaktu. Nie wolno przedstawiać starszego APK jako najnowszego.

## 6. Granice uprawnień

- Prace na gałęziach roboczych i przygotowywanie PR są dozwolone.
- Nie scalać do `main`, nie wdrażać produkcji, nie zmieniać sekretów ani nie wykonywać nieodwracalnych działań bez osobnej, wyraźnej zgody.
- Nie używać rzeczywistych danych użytkowników w testach.
- Nie ujawniać sekretów w logach, commitach ani dokumentacji.
- Nie deklarować działania na produkcji na podstawie samych testów CI.

## 7. Format raportu po każdym etapie

1. **Wykonano:** konkretne pliki, commit i PR.
2. **Testy:** PASS / FAIL / BLOCKED oraz identyfikator workflow.
3. **Ryzyka i zależności:** co nadal blokuje integrację.
4. **Następny krok:** jedna najważniejsza bezpieczna czynność.

---
**Cel operacyjny:** najpierw niezawodny czat, zadania Agenta i pamięć; następnie pełna weryfikacja aplikacji na Androidzie i PWA. Nie utożsamiać zapisu wiedzy z trenowaniem modelu ani testów CI z potwierdzeniem produkcji.
