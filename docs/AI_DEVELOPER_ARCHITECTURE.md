# AI Developer — architektura i plan wdrożenia

## Cel

AI Developer jest odrębnym modułem technicznym Wspólnej Nadziei, zintegrowanym z istniejącym systemem agentów. Jego zadaniem jest skracanie czasu od wykrycia problemu do zweryfikowanej poprawki: analiza repozytorium, diagnoza, plan, zmiana na gałęzi roboczej, testy, niezależna recenzja i zapis sprawdzonej lekcji.

Nie jest drugim interfejsem czatu ani autonomicznym administratorem produkcji.

## Zasady architektoniczne

1. **Oddzielony moduł, wspólna aplikacja.** Logika AI Developer ma własne moduły, testy, zadania i pamięć. Komunikuje się z Mózgiem, Doradcą, Inżynierem i Sceptykiem przez jawne kontrakty oraz identyfikator korelacji.
2. **Wiele modeli, bez pozornej niezależności.** Każda rola może mieć osobno skonfigurowanego dostawcę/model. Historia przebiegu zapisuje faktycznego dostawcę i model. Dwie role korzystające z tego samego modelu nie są przedstawiane jako niezależne modele.
3. **Praca równoległa z limitami.** Niezależne zadania mogą działać równolegle; wspólne pliki, migracje i zależności wymagają koordynacji. Limity, timeouty, retry i anulowanie muszą być jawne.
4. **Testy są warunkiem ukończenia.** Poprawka nie otrzymuje statusu zweryfikowanej, dopóki wymagane testy nie zakończą się sukcesem. Brak środowiska do uruchomienia testu oznacza status niezweryfikowany.
5. **Pamięć oparta na dowodach.** Zapisujemy problem, przyczynę, pliki/wersję, zmianę, testy, wynik, źródła i poziom pewności. Hipotezy nie są oznaczane jako rozwiązania zweryfikowane. Deduplikacja zapobiega powtarzaniu identycznych analiz.
6. **Bezpieczeństwo i kontrola człowieka.** Sekrety pozostają w środowisku serwera. Agent może analizować i przygotowywać poprawki na gałęziach roboczych. Nie scala do `main`, nie wdraża produkcji, nie zmienia sekretów, nie publikuje i nie wykonuje działań płatnych bez wyraźnej zgody.
7. **Brak blokady na dostawcę.** Integracje korzystają z adapterów i jawnej konfiguracji. Klucze są opcjonalne; brak klucza oznacza brak dostępności danego dostawcy, a nie symulację jego działania.

## Router modeli — pierwszy etap

Plik `ai-model-router.js` wprowadza adaptery zgodne z API Chat Completions dla:
- Groq — `GROQ_API_KEY`, opcjonalnie `GROQ_MODEL`;
- OpenAI — `OPENAI_API_KEY`, opcjonalnie `OPENAI_MODEL`;
- OpenRouter — `OPENROUTER_API_KEY`, opcjonalnie `OPENROUTER_MODEL`;
- Together AI — `TOGETHER_API_KEY`, opcjonalnie `TOGETHER_MODEL`;
- Cerebras — `CEREBRAS_API_KEY`, opcjonalnie `CEREBRAS_MODEL`.

Dostawca dla roli może być wskazany zmienną `AI_MODEL_BRAIN_PROVIDER`, `AI_MODEL_ADVISOR_PROVIDER`, `AI_MODEL_ENGINEER_PROVIDER`, `AI_MODEL_SKEPTIC_PROVIDER`, `AI_MODEL_DEVELOPER_PROVIDER` lub `AI_MODEL_REVIEWER_PROVIDER`. Wartości to wyłącznie nazwy obsługiwanych dostawców. Router nie przyjmuje dowolnych URL-i, nie zwraca kluczy i zwraca metadane rzeczywistego dostawcy/modelu oraz token usage, jeśli dostawca je poda.

Router został już podłączony do przebiegu Rady AI w `agent.js`. Rola jest rozpoznawana na podstawie jawnego promptu systemowego, a wybór dostawcy odbywa się według `AI_MODEL_<ROLE>_PROVIDER`. Historia posiedzenia zapisuje metadane dostawcy/modelu i token usage, jeśli dostawca je udostępnia. Jeśli nie skonfigurowano żadnego dostawcy w routerze, pozostaje dotychczasowa ścieżka Groq. Różne modele dla ról wymagają skonfigurowania odpowiednich kluczy i nazw modeli w środowisku serwera. Nie dodawać sekretów do repozytorium ani do logów.

## Docelowy przepływ AI Developer

1. Odczyt stanu repozytorium, aktywnej gałęzi, otwartych PR, workflow i mapy modułów.
2. Utworzenie małych zadań z kryteriami akceptacji i zależnościami.
3. Równoległa analiza zadań, z blokadą zadań współdzielących zasoby.
4. Debata: Mózg formułuje hipotezę; Doradca ją kwestionuje; Inżynier projektuje minimalną poprawkę i test; Sceptyk próbuje obalić diagnozę. W miarę konfiguracji role korzystają z różnych modeli.
5. Przygotowanie zmiany wyłącznie na gałęzi roboczej, przegląd diff i testy regresyjne.
6. Niezależna recenzja oraz zapis wyniku testów i kosztu/token usage, jeśli dane są dostępne.
7. Utworzenie propozycji PR do zatwierdzenia. Produkcja pozostaje nietknięta.

## Etapy realizacji

- **A. Fundament modeli:** router, walidacja konfiguracji, testy, rejestrowanie rzeczywistej tożsamości dostawcy/modelu.
- **B. Orkiestrator pracy:** kolejka zadań developerskich, zależności, lease/heartbeat, retry z backoffem, limity globalne i metryki.
- **C. Pętla testowania:** wykonanie testów w izolowanym środowisku/CI, raport testów i blokada statusu verified przy niepowodzeniu.
- **D. Integracja Rady:** odrębne modele dla ról, zapis przebiegów, niezależna recenzja i krytyka.
- **E. Pamięć inżynierska:** indeksowanie rozwiązań, podobieństwo/deduplikacja, ważność wersji, status weryfikacji i regresje.
- **F. Interfejs:** panel z kolejką, postępem, wynikami, kosztami i przyciskiem akceptacji propozycji.

## Kryteria gotowości

AI Developer jest uznany za działający dopiero, gdy:
- potrafi pobrać i przeanalizować aktualny kod;
- potrafi przygotować poprawkę na osobnej gałęzi;
- uruchamia testy w rzeczywistym środowisku i przechowuje ich wynik;
- blokuje uznanie poprawki za zweryfikowaną, gdy testy nie przejdą;
- potrafi prowadzić kilka niezależnych zadań bez przekroczenia limitów;
- rejestruje faktyczne modele użyte przez role;
- pamięć odróżnia wiedzę potwierdzoną od hipotez;
- żadne działanie produkcyjne nie zachodzi bez zgody.

## Stan tej iteracji

Wprowadzono router modeli, testy jednostkowe, integrację routera z Radą AI i zapis metadanych modeli w historii posiedzeń. Domyślna równoległość workerów agenta została ustawiona na maksymalną bezpieczną wartość 8 (limit twardy pozostaje 8). AI Developer nadal nie ma własnego izolowanego runnera testów ani automatycznego mechanizmu naprawiania repozytorium; to kolejne etapy, które muszą być potwierdzone testami.
