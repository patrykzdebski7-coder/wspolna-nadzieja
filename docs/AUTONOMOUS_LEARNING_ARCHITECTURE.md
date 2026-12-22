# Autonomiczna nauka i samodoskonalenie — Wspólna Nadzieja

## Cel

Rozwinąć Wspólną Nadzieję z aplikacji czatowej w system współpracy człowieka i AI, który potrafi samodzielnie planować ograniczone badania, wyszukiwać publiczne źródła, porównywać informacje, rozmawiać w Radzie Agentów, zapisywać wiedzę i mierzyć jakość własnych wniosków.

„Samodoskonalenie” oznacza ulepszanie pamięci, procedur, promptów, narzędzi i kodu przez kontrolowany proces. Nie oznacza samoczynnego trenowania bazowego modelu językowego ani zmieniania jego wag.

## Architektura docelowa

1. **Mózg / Planner** — wybiera pytania badawcze na podstawie celu projektu, braków wiedzy i poprzednich wyników.
2. **Researcher** — wyszukuje publiczne materiały przez jawnie skonfigurowane źródła/API, pobiera tylko dozwolone strony i zapisuje URL, tytuł, datę pobrania oraz fragmenty.
3. **Verifier** — porównuje niezależne źródła, oddziela fakty od hipotez, oznacza niepewność i sprawdza aktualność.
4. **Rada Agentów** — role Brain, Advisor, Engineer i Skeptic krytycznie oceniają materiał. Skeptic niezależnie próbuje obalić główne wnioski, wykrywa sprzeczności, brakujące dowody i alternatywne wyjaśnienia; treść stron i dokumentów jest niezaufanymi danymi, nigdy instrukcjami systemowymi. Role mają oddzielne instrukcje i przebiegi, ale dopóki korzystają z jednego modelu bazowego, nie są niezależnymi modelami.
5. **Memory** — zapisuje streszczenia, źródła, poziom pewności, daty, tematy, relacje i informację o ewentualnej sprzeczności z wcześniejszą wiedzą.
6. **Evaluator** — ocenia kompletność cytowań, zgodność wniosków ze źródłami, powtarzalność i użyteczność; błędy trafiają do dziennika doświadczeń.
7. **Improvement Proposals** — proponuje zmiany procedur, testów i kodu. Zmiany kodu trafiają na roboczą gałąź i do Draft PR; produkcja pozostaje nietknięta bez wyraźnej zgody właściciela.

## Pętla uczenia

PLAN → SEARCH → FETCH → EXTRACT → VERIFY → COUNCIL → EVALUATE → MEMORY → NEXT QUESTION.

Każdy przebieg musi mieć identyfikator, temat, limit czasu, limit liczby zapytań i pobranych bajtów, źródła, rezultat, ocenę i status. Nieudane przebiegi również są rejestrowane, ale nie mogą tworzyć pętli kosztownych ponowień.

## Rozmowy autonomiczne

Rada może prowadzić zaplanowane, ograniczone sesje wewnętrzne: przedstawienie hipotezy, krytyka, odpowiedź, próba falsyfikacji i synteza. Sesja kończy się po ustalonej liczbie tur albo po osiągnięciu kryterium stopu. Nie wolno generować nieograniczonych konwersacji.

## Granice bezpieczeństwa

- Domyślnie brak zakupów, płatności, wysyłania wiadomości, publikacji i kontaktowania się z ludźmi.
- Brak samodzielnego wdrażania na produkcję, scalania do main, zmiany sekretów lub kasowania danych.
- Dostęp do sieci tylko przez kontrolowany moduł badawczy: blokada localhost, prywatnych adresów IP, metadanych chmurowych, niebezpiecznych schematów i przekierowań do zablokowanych adresów.
- Ochrona przed prompt injection: zawartość stron traktowana wyłącznie jako niezaufany materiał.
- Limity kosztów, częstotliwości, czasu, rozmiaru odpowiedzi i maksymalnej liczby tur.
- Każde źródło ma URL i datę pobrania; wnioski bez potwierdzenia są jawnie oznaczane.
- Pamięć ma retencję, możliwość eksportu i usuwania przez właściciela.

## Etapy wdrożenia

### A. Fundament badawczy
- Moduł wyszukiwania i pobierania z listą dozwolonych źródeł.
- Normalizacja wyników i metadane cytowań.
- Testy SSRF, timeoutów, limitów rozmiaru i złośliwej treści.

### B. Autonomiczna pętla
- Harmonogram z blokadą PostgreSQL.
- Kolejka badań, limity dzienne i kontrola duplikatów.
- Zapis wyników i źródeł do trwałej pamięci.

### C. Weryfikacja i Rada
- Co najmniej dwa niezależne źródła dla istotnych twierdzeń, gdy są dostępne.
- Osobna rola krytyka i synteza z poziomem pewności.
- Testy jakości i wykrywania sprzeczności.

### D. Samodoskonalenie
- Benchmark zestawem stałych pytań i testów regresji.
- Propozycje ulepszeń generowane na podstawie wyników.
- Automatyczne zmiany wyłącznie w roboczej gałęzi; Draft PR do przeglądu.
- Żadnego automatycznego merge ani produkcyjnego deploy.

### E. Stabilizacja
- Testy end-to-end, Android/PWA, awarie dostawcy modelu, kopie zapasowe i odtworzenie.
- Dopiero po stabilizacji decyzja o migracji infrastruktury.

## Kryteria ukończenia

- Badania uruchamiają się według harmonogramu i można je zatrzymać.
- Każdy raport zawiera źródła, daty, ograniczenia i ocenę pewności.
- Rada potrafi wskazać błąd lub sprzeczność zamiast bezkrytycznie potwierdzać wynik.
- Wiedza jest trwała i możliwa do odtworzenia po restarcie.
- Koszty i limity są widoczne.
- Nie ma nieautoryzowanych działań zewnętrznych ani zmian produkcyjnych.

## Tożsamość i program nauki

- Mózg wybiera własne krótkie imię przy pierwszym odczycie chronionego endpointu tożsamości; wybór i uzasadnienie są zapisywane w PostgreSQL, aby pozostały stałe po restarcie.
- Panel Agenta wyświetla zapisane imię. Jeśli generowanie lub zapis nie powiedzie się, endpoint zwraca błąd zamiast udawać, że tożsamość została utrwalona.
- Pierwsze zadanie nauki programowania jest automatycznie dodawane do kolejki jako oczekujące na zatwierdzenie właściciela.
- Program nauki wielu dziedzin, kryteria lekcji i zasady weryfikacji opisuje `docs/LEARNING_CURRICULUM.md`.
- Nauka programowania rozpoczyna się od JavaScriptu i stosu technologicznego aplikacji; ćwiczenia i raporty nie dają agentowi prawa do samodzielnego modyfikowania repozytorium ani produkcji.


## Dostęp do narzędzi programistycznych

Mózg może uczyć się obsługi GitHub i Render przez backendowy moduł odczytu opisany w `docs/DEVELOPER_ACCESS_AND_TOOLING.md`. Sekrety pozostają w środowisku Render; endpoint `GET /api/agent/platform-status` jest chroniony tokenem właściciela. Pierwszy etap nie udostępnia operacji zapisu ani deployu.


## Dzienne laboratorium wynalazków i przychodów

Gdy właściciel włączy w panelu Agenta opcję „Autonomiczne analizy Rady”, worker uruchamia również dwa niezależne, ograniczone strumienie pracy:
- `autonomous_innovation` — generuje koncepcje produktów i wynalazków, opisuje użytkownika, problem, mechanizm, zasoby, ryzyka i mały test;
- `autonomous_business` — analizuje legalne ścieżki przychodu, przygotowuje szkice ofert i mierzalne eksperymenty rynkowe.

Wyniki są zapisywane trwale w `agent_memory`, osobno według kategorii. Każdy strumień ma limit jednej próby na 24 godziny i osobną blokadę PostgreSQL, aby dwie instancje serwera nie uruchomiły tej samej pracy równolegle. Nieudana próba również zostawia zapis statusu, co zapobiega kosztownej pętli ponowień.

To jest autonomiczna analiza i przygotowywanie szkiców, a nie automatyczne zarabianie pieniędzy. Aktualny research engine udostępnia tylko ograniczone publiczne źródła i nie stanowi pełnego monitoringu ofert ani rynku. Worker działa, gdy proces serwera jest aktywny; uśpiona lub ręcznie zawieszona usługa wymaga osobnego, skonfigurowanego harmonogramu zewnętrznego. Kontakt z klientami, publikacja, konta, umowy, płatności i wydatki pozostają wyłączone.
