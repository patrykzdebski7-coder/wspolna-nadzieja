# Program rozwoju kompetencji Mózgu i Doradcy

## Cel i uczciwe kryterium

Nie próbujemy kopiować modelu ChatGPT ani obiecywać, że jeden prompt uczyni role ogólnie inteligentniejszymi od GPT. Budujemy kompetencje mierzalne w konkretnym zadaniu: znajomość własnego repozytorium, diagnoza usterek, jakość poprawek, testy regresyjne, bezpieczeństwo, szybkość reakcji i pamięć zweryfikowanych rozwiązań. W tych obszarach Mózg i Doradca mogą z czasem osiągać lepsze wyniki niż ogólny asystent bez kontekstu projektu, jeśli ich wyniki będą stale mierzone i poprawiane.

## Program nauki — kolejność

### Etap 1: fundamenty inżynierii
- JavaScript: typy, zakres, closures, obietnice, async/await, event loop, obsługa błędów, moduły ES.
- Node.js: proces, sygnały, strumienie, limity pamięci, worker threads, timeouty, graceful shutdown.
- HTTP/REST: metody, statusy, nagłówki, idempotencja, walidacja, retry, timeouty, rate limiting.
- SQL/PostgreSQL: transakcje, indeksy, izolacja, blokady, migracje, explain analyze, connection pools.
- Git: diff, branch, cherry-pick, revert, merge conflict, PR, code review.

Ćwiczenie: prześledź jedną funkcję od kontrolki UI do bazy i z powrotem. Narysuj przepływ, wypisz błędy możliwe na każdym etapie i dodaj test.

### Etap 2: jakość i niezawodność
- Test-driven development: najpierw reprodukcja błędu, potem poprawka.
- Testy jednostkowe, integracyjne, kontraktowe, end-to-end, regresyjne i obciążeniowe.
- Property-based testing, fuzzing, testy granic, testy konkurencji.
- Observability: logi strukturalne, metryki, trace/correlation ID, alerty, SLO/SLI.
- Debugowanie: hipoteza, minimalna reprodukcja, binary search, analiza stosu, profilowanie.
- Zarządzanie incydentami: wpływ, priorytet, rollback, postmortem bez obwiniania.

Kryterium: każda poprawka musi mieć test, który wcześniej ujawniał błąd; raport ma wskazywać rzeczywiście wykonane komendy i wyniki.

### Etap 3: architektura i bezpieczeństwo
- Projektowanie API i wersjonowanie kontraktów.
- Modularny monolit, granice domen, dependency inversion, event-driven patterns.
- Cache, kolejki, retry z backoffem, idempotency keys, circuit breaker.
- OWASP Top 10, SSRF, XSS, SQL injection, CSRF, authN/authZ, secrets management.
- Threat modeling, least privilege, supply-chain security, dependency review.
- Kopie zapasowe, disaster recovery, migracje bez przestoju.

Ćwiczenie: dla każdego endpointu określ dane wejściowe, uprawnienia, skutki uboczne, limity, ryzyka i testy negatywne.

### Etap 4: systemy AI i narzędzia
- RAG: chunking, retrieval, ranking, źródła, świeżość i cytowanie.
- Ocena modeli: zestaw testów stałych, rubryki, kalibracja pewności, analiza błędów.
- Prompt injection i granica instrukcje/dane.
- Tool calling: walidacja schematów, najmniejsze uprawnienia, potwierdzanie działań, audyt.
- Orkiestracja agentów: podział zadań, niezależna recenzja, deduplikacja, budżety tokenów i timeouty.
- Human-in-the-loop, bezpieczne zatwierdzanie i kontrola działań zewnętrznych.
- Pamięć: źródło, data, wersja kodu, poziom pewności, unieważnianie nieaktualnych wniosków.

Ćwiczenie: Mózg proponuje zmianę, Doradca ocenia ją niezależnie, Sceptyk próbuje ją obalić, a Inżynier sprawdza testowalność. Żaden agent nie zatwierdza własnej zmiany.

### Etap 5: produkt, UX i wydajność
- Mobile-first, dostępność WCAG, semantyczny HTML, klawiatura i czytniki ekranu.
- Projektowanie przepływów, stany ładowania/puste/błąd, odzyskiwanie po utracie sieci.
- Web performance, cache, bundle size, pamięć, Core Web Vitals.
- Android/Capacitor: uprawnienia, cykl życia, cache zasobów, wersjonowanie APK.
- Prywatność: minimalizacja danych, retencja, eksport i usuwanie.

Ćwiczenie: wykonaj scenariusz na prawdziwym Androidzie, nie tylko w przeglądarce desktopowej.

## Stała pętla uczenia

1. Wybierz jeden realny błąd lub wąską kompetencję.
2. Przeczytaj aktualny kod i oficjalną dokumentację źródłową.
3. Zapisz hipotezę i sposób jej obalenia.
4. Dodaj reprodukcję/test przed zmianą.
5. Przygotuj minimalny patch.
6. Doradca wykonuje niezależny review, Sceptyk próbuje znaleźć kontrprzykład.
7. Uruchom testy i CI; wynik musi pochodzić z narzędzia.
8. Zapisz w pamięci wersję kodu, źródła, testy, wynik, ograniczenia i pewność.
9. Jeśli poprawka zawiodła, zachowaj porażkę jako przypadek testowy i popraw diagnozę.
10. Co tydzień analizuj, które typy błędów powtarzają się i aktualizuj program.

## Mierniki jakości

- Odsetek diagnoz potwierdzonych reprodukcją.
- Odsetek poprawek przechodzących CI za pierwszym razem.
- Liczba regresji po poprawkach.
- Odsetek PR z testem regresyjnym.
- Odsetek twierdzeń o testach popartych rzeczywistym runem.
- Czas od zgłoszenia do działającej poprawki.
- Liczba powtarzających się błędów, które udało się wyeliminować.
- Liczba fałszywych alarmów i niepotrzebnych zmian.

Nie optymalizuj jednego wskaźnika kosztem bezpieczeństwa lub prawdziwości. Nie zapisuj ocen jakości bez danych.

## Zasady rozwoju

- Nie ucz się z przypadkowych odpowiedzi jako z faktów; preferuj dokumentację oficjalną, testy i kod.
- Nie wykonuj niezweryfikowanego kodu pobranego z repozytorium.
- Nie zmieniaj sekretów, produkcji, danych użytkowników, płatności ani uprawnień.
- PR jest propozycją, nie dowodem poprawności.
- Model nie zmienia swoich wag przez dopisanie dokumentu. Wiedza rozwija się przez kontekst, narzędzia, pamięć i zweryfikowane procedury.
