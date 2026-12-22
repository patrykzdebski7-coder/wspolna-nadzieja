# Wspólna Nadzieja — zweryfikowany plan wykonawczy

**Stan na:** 2026-12-22  
**Repozytorium:** `patrykzdebski7-coder/wspolna-nadzieja`  
**Punkt odniesienia:** `main` — `eaddd8e45d2522fd05f71372dd42b379cddc381e`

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
- Wcześniejszy PR #40 również jest w historii `main`.

PR #43 i #45 zamknięto jako zastąpione przez kod/testy obecne na aktualnej bazie. PR #53 zamknięto po przeniesieniu jego testu na aktualny `main` w PR #55.

## 2. Kontrole i granice dowodów

- CI ma usługę PostgreSQL 16 i zmienną `TEST_DATABASE_URL`.
- PR-y #46–#55 miały zaliczone wymagane testy przed scaleniem.
- Najnowszy commit `main` po scaleniu #55 wymaga ponownego odczytu check-runs; nie uznawać kontroli za zakończone, jeśli są jeszcze w toku.
- Niepotwierdzone na hostingu: rzeczywiste wywołanie skonfigurowanego modelu, trwałość PostgreSQL na produkcji, pełne testy przeglądarkowe, Android/PWA i test obciążeniowy.
- Nie przedstawiać starszego APK jako najnowszego. Każdy APK musi mieć commit źródłowy, workflow i artefakt.

## 3. Następna kolejność

### Priorytet 1 — potwierdzić rdzeń
1. Odczytać końcowy status check-runs najnowszego `main`.
2. Uruchomić/zweryfikować pełny test integracyjny: UI → API → model → zapis → odtworzenie.
3. Sprawdzić zachowanie Agenta przy równoległych workerach, utracie lease i ponownym przejęciu zadania.
4. Sprawdzić, czy pamięć pending/unverified/rejected nie trafia do promptu oraz czy zatwierdzenie właściciela jest audytowane.

### Priorytet 2 — przejrzeć większe otwarte prace
- **#39** — nowy interfejs i mapa wiedzy: porównać z aktualnym UI, sprawdzić dostępność mobilną i regresje.
- **#36** — nauka niezależna od cyklu życia aplikacji: sprawdzić harmonogram, blokady, limity i zatrzymanie.
- **#21** — niezależny Doradca: sprawdzić realny routing, limity i bezpieczny fallback.
- **#20** — Android APK: sprawdzić build, podpisywanie i artefakt; nie zakładać, że zielony backendowy CI daje nowy APK.
- Pozostałe starsze PR-y oceniać względem aktualnego `main`; zamykać duplikaty dopiero po potwierdzeniu, że zmiana jest już obecna.

### Priorytet 3 — pełne testy end-to-end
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
