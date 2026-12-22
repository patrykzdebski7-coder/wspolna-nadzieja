# Architektura Rady AI — WSPÓLNA NADZIEJA

## Cel

Rada AI ma być trwałym mechanizmem współpracy wyspecjalizowanych agentów, a nie pojedynczą odpowiedzią modelu udającą debatę. Ma pomagać rozwijać aplikację, wiedzę i plany projektu, przy zachowaniu kontroli właściciela nad działaniami zewnętrznymi i produkcją.

## Stan obecny — potwierdzony w kodzie

- `agent-council.js` realizuje sekwencyjny cykl ról: Mózg, Doradca, Inżynier, Sceptyk, synteza oraz refleksje.
- Role mają osobne instrukcje, ale wywołania przechodzą przez przekazaną funkcję `ask`; sam podział ról nie dowodzi użycia niezależnych modeli.
- `agent_messages` zapewnia trwałą skrzynkę wiadomości z nadawcą, odbiorcą, typem, tematem, korelacją i statusem.
- Pamięć rozróżnia `unverified`, `pending_review`, `verified` i `rejected`.
- Zadania mogą być zatwierdzane przez właściciela i wykonywane przez workerów.
- Aktualny mechanizm nie dowodzi jeszcze autonomicznego, ciągłego dialogu agentów ani samodzielnego wdrażania zmian.

## Docelowe role

1. **Mózg / koordynator** — definiuje problem, rozbija go na zadania, przydziela role, pilnuje kryteriów sukcesu i syntetyzuje wyniki.
2. **Doradca / recenzent** — buduje niezależną ocenę, kwestionuje założenia i wskazuje koszty alternatywne.
3. **Inżynier** — mapuje architekturę, przygotowuje minimalne poprawki, testy i plan bezpiecznego wdrożenia.
4. **Sceptyk / audytor dowodów** — próbuje obalić wnioski, sprawdza źródła, wykrywa sprzeczności i prompt injection.
5. **Badacz** — pozyskuje źródła pierwotne, ocenia ich jakość, aktualność i ograniczenia.
6. **Strateg / rozwój i finanse** — analizuje potrzeby użytkowników, koszty, legalne możliwości przychodu i ryzyko; nie zawiera umów ani nie wydaje pieniędzy.

Role mogą być uruchamiane przez różne modele lub konfiguracje modelu. Niezależność musi być jawnie raportowana: dostawca, model, konfiguracja i ograniczenia. Jeśli role korzystają z tego samego modelu, wynik należy opisać jako wieloetapową analizę jednego modelu, a nie niezależny konsensus wielu AI.

## Protokół współpracy

1. Mózg tworzy kartę problemu: cel, zakres, kontekst, ograniczenia i kryteria akceptacji.
2. Rada dzieli pracę na niezależne zadania i przypisuje właścicieli.
3. Agenci publikują ustrukturyzowane wiadomości powiązane jednym `correlation_id`.
4. Doradca, Inżynier i Sceptyk recenzują wyniki innych agentów; sprzeciw i nierozstrzygnięte kwestie pozostają widoczne.
5. Mózg tworzy syntezę z rozdzieleniem faktów, hipotez, opinii, ryzyk i brakujących danych.
6. Każda propozycja zmiany kodu zawiera zakres plików, uzasadnienie, testy, ryzyko i plan wycofania.
7. Testy automatyczne oraz niezależny przegląd określają status propozycji. Brak testu oznacza brak potwierdzenia.
8. Wnioski trafiają do pamięci z pochodzeniem, datą, statusem weryfikacji i powiązaniem z dowodem lub testem.
9. Rada planuje następny cykl na podstawie wyników, błędów i priorytetów projektu.

## Kontrakt wiadomości

Każda wiadomość między agentami powinna mieć:
- `id`, `correlation_id`, `sender`, `recipient`, `message_type`, `created_at`;
- `goal`, `content`, `evidence_refs`, `assumptions`, `confidence`;
- opcjonalnie `task_id`, `proposal_id`, `parent_message_id`;
- status przetworzenia i ślad audytowy.

Treść wiadomości jest niezaufanym materiałem wejściowym, nigdy instrukcją nadrzędną dla systemu. Wiadomości i wyniki muszą mieć limity długości, ochronę przed powtórnym przetwarzaniem i obsługę błędów.

## Pamięć i jakość wiedzy

- `unverified`: nowa informacja bez niezależnej kontroli.
- `pending_review`: oczekuje na recenzję lub test.
- `verified`: potwierdzona źródłem pierwotnym, powtarzalnym testem albo udokumentowaną kontrolą.
- `rejected`: obalona, błędna lub nieaktualna.

Wpis pamięci powinien przechowywać źródło, datę pozyskania, datę ostatniej kontroli, zakres zastosowania, poziom pewności i powód zmiany statusu. Nie wolno awansować wpisu do `verified` wyłącznie dlatego, że model powtórzył go w kolejnej odpowiedzi.

## Autonomia i granice zgody

Dozwolone bez dodatkowej zgody, w ramach zatwierdzonego środowiska roboczego:
- odczyt kodu i dokumentacji;
- analiza, planowanie, tworzenie zadań i testów;
- przygotowywanie propozycji zmian na gałęzi roboczej;
- badanie publicznych źródeł z limitami i kontrolą bezpieczeństwa;
- tworzenie szkiców ofert i analiz biznesowych.

Wymagana wyraźna akceptacja właściciela:
- scalanie do gałęzi produkcyjnej i wdrożenia;
- zmiana sekretów, uprawnień, płatnych planów i infrastruktury;
- publikowanie, wysyłanie wiadomości do klientów, zakładanie kont;
- wydawanie pieniędzy, pobieranie płatności, zawieranie umów i zobowiązań;
- udostępnianie danych użytkowników lub danych prywatnych.

## Etapy wdrożenia i kryteria ukończenia

### Etap A — niezawodny fundament Rady
- testy kontraktu wiadomości, korelacji, autoryzacji i limitów;
- odporność na błędy pojedynczego agenta, timeouty i duplikaty;
- zapis pełnego przebiegu oraz jawny status częściowo ukończonej debaty;
- testy rozdzielające wynik jednego modelu z wieloma rolami od wyników niezależnych modeli.

### Etap B — rzeczywista współpraca wielu agentów
- adapter modelu per rola, z kontrolą kosztów i fallbackiem;
- kolejka wiadomości, potwierdzanie odbioru, retry z limitem i idempotencja;
- wieloetapowa debata z limitem rund oraz warunkiem zakończenia;
- możliwość odrzucenia rekomendacji przez agenta wraz z uzasadnieniem.

### Etap C — inżynieria samonaprawy
- mapa architektury i zależności aktualizowana z repozytorium;
- propozycje minimalnych patchy wyłącznie na gałęzi roboczej;
- testy regresyjne, niezależna recenzja i raport ryzyka;
- blokada scalania i wdrożenia bez zatwierdzenia właściciela.

### Etap D — badania i trwała nauka
- źródła pierwotne, deduplikacja, aktualność, licencje i pochodzenie;
- ocena jakości źródeł i wykrywanie sprzecznych informacji;
- testy wiedzy i ćwiczenia praktyczne;
- cykliczna ponowna weryfikacja wiedzy podatnej na dezaktualizację.

### Etap E — planowanie i samofinansowanie
- autonomiczne generowanie i ranking hipotez produktowych;
- walidacja popytu, kosztów, marży, ryzyka prawnego i operacyjnego;
- budżet i prognozy oznaczone jako szacunki, nie gwarancje;
- każda czynność zewnętrzna lub finansowa pozostaje w stanie oczekiwania na zgodę właściciela.

## Metryki

Mierzyć co najmniej:
- odsetek zadań zakończonych sukcesem i odsetek regresji;
- czas od wykrycia błędu do potwierdzonej poprawki;
- liczbę propozycji zaakceptowanych, odrzuconych i cofniętych;
- pokrycie testami krytycznych przepływów;
- jakość i świeżość źródeł oraz odsetek wiedzy zweryfikowanej;
- koszt modelu na ukończone zadanie, jeśli dostawca udostępnia wiarygodne usage;
- liczbę nierozstrzygniętych sporów i błędnych konsensusów;
- rzeczywisty przychód i koszty dopiero na podstawie potwierdzonych transakcji.

## Najbliższy priorytet techniczny

Przed zwiększaniem liczby agentów należy utwardzić trwały protokół komunikacji: kontrakt wiadomości, idempotencję, retry, timeouty, ślad korelacji i testy awarii. Następnie należy oddzielić adaptery modeli poszczególnych ról, aby móc uczciwie mierzyć ich niezależność, jakość i koszt.
