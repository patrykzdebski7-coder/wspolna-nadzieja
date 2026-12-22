# WSPÓLNA NADZIEJA

## Kompletny dokument przekazania projektu dla AI i zespołu ludzkiego

### 1. MISJA PROJEKTU

WSPÓLNA NADZIEJA to projekt systemu współpracy człowieka i sztucznej inteligencji.

Nie jest to wyłącznie chatbot ani zbiór niezależnych modułów. Celem jest stworzenie zintegrowanego środowiska AI, które potrafi:

- rozumieć człowieka i jego intencje;
- pamiętać wcześniejsze rozmowy i postępy projektów;
- analizować problemy i proponować rozwiązania;
- kwestionować błędne założenia człowieka oraz własne;
- współpracować z wyspecjalizowanymi agentami;
- wykonywać zadania za pomocą dostępnych narzędzi;
- analizować wyniki i doskonalić własne procedury działania.

Fundamentem projektu jest współpraca, odpowiedzialność, uczciwość i rozwój.

### 2. INFORMACJE TECHNICZNE

Repozytorium: https://github.com/patrykzdebski7-coder/wspolna-nadzieja

Aplikacja produkcyjna: https://wspolna-nadzieja.onrender.com

Technologie:

- JavaScript / Node.js
- backend Express
- PostgreSQL
- frontend HTML, CSS i JavaScript
- PWA
- Capacitor / Android
- GitHub Actions
- Render
- zewnętrzne API modeli AI

Aktualny projekt wykorzystuje model zewnętrzny przez API. Nie należy twierdzić, że system posiada własny, niezależnie wytrenowany model bazowy.

### 3. AKTUALNE ZADANIA ROZWOJOWE

Otwarta gałąź naprawcza: `fix/core-app-rebuild`

Pull Request: https://github.com/patrykzdebski7-coder/wspolna-nadzieja/pull/37

Druga gałąź: `feat/scheduled-autonomous-learning`

Pull Request: https://github.com/patrykzdebski7-coder/wspolna-nadzieja/pull/36

Oba PR wymagają niezależnej kontroli. Nie wolno zakładać, że wszystkie funkcje są już gotowe tylko dlatego, że istnieje ich kod.

### 4. GŁÓWNE MODUŁY

**MÓZG** — centralny system rozumowania, kontekstu, pamięci i koordynacji.

**DORADCA** — analiza problemów, porównywanie możliwości i przygotowywanie rekomendacji.

**RADA AGENTÓW** — współpraca agentów, przedstawianie różnych argumentów i krytyczna ocena wniosków.

**PRZEDSIĘBIORCA AI** — analiza możliwości biznesowych, pomysłów na produkty, usług i potencjalnych źródeł przychodu.

**LABORATORIUM INNOWACJI** — generowanie pomysłów, wynalazków i ocena ich wykonalności.

**STUDIO KREATYWNE** — tworzenie tekstów, koncepcji i materiałów kreatywnych.

**GŁOS I AWATAR** — komunikacja głosowa, transkrypcja, synteza mowy i awatar Pupun.

### 5. WYMAGANIA DOTYCZĄCE PAMIĘCI

System powinien rozróżniać:

1. Historię rozmowy.
2. Trwałą pamięć użytkownika.
3. Pamięć projektową.
4. Wiedzę i dokumentację.
5. Wyniki analiz agentów.
6. Wnioski z wcześniejszych błędów.

Wymagana jest możliwość zapisywania, odczytywania, aktualizowania i kontrolowania pamięci.

Nie wolno uznawać pamięci localStorage za pełnoprawną pamięć serwerową.

### 6. WYMAGANIA DOTYCZĄCE AGENTÓW

Każdy agent powinien mieć:

- jasno określoną rolę;
- zakres odpowiedzialności;
- dostępny zestaw narzędzi;
- pamięć odpowiednią do wykonywanego zadania;
- możliwość przedstawiania źródeł;
- mechanizm raportowania błędów;
- możliwość przekazywania wyników innym agentom.

Agenci nie mogą udawać niezależnych modeli, jeśli w rzeczywistości korzystają z tego samego modelu bazowego.

### 7. AUTONOMIA

System powinien stopniowo uzyskiwać zdolność do:

- samodzielnego wykrywania problemów;
- proponowania celów rozwojowych;
- przeprowadzania analiz;
- przygotowywania i testowania zmian;
- oceniania rezultatów;
- zapisywania wniosków;
- przedstawiania człowiekowi raportów.

Działania wewnętrzne i odwracalne mogą być automatyzowane w przyznanym zakresie.

Publikacje, transakcje, zakupy, kontakty zewnętrzne, umowy, zmiany sekretów i działania produkcyjne wymagają odpowiednich uprawnień.

### 8. ZASADY BEZPIECZEŃSTWA

Obowiązkowo:

- API keys wyłącznie po stronie serwera;
- brak sekretów w repozytorium;
- walidacja danych wejściowych;
- kontrola uprawnień;
- bezpieczna obsługa błędów;
- ochrona danych osobowych;
- testy przed scaleniem;
- kopie zapasowe danych;
- kontrola zmian w bazie danych.

### 9. PLAN KONTROLI I NAPRAW

Wymagana kolejność:

1. Audyt całego repozytorium.
2. Weryfikacja konfiguracji backendu i bazy PostgreSQL.
3. Test wysyłania wiadomości do AI.
4. Test zapisywania i przywracania historii rozmów.
5. Test pamięci projektowej.
6. Test komunikacji między agentami.
7. Test panelu Agenta.
8. Test Laboratorium Innowacji.
9. Test Przedsiębiorcy AI.
10. Test mikrofonu i transkrypcji.
11. Test odpowiedzi głosowej i awatara.
12. Testy Androida.
13. Testy bezpieczeństwa.
14. Testy całego systemu end-to-end.

Każdy test musi posiadać wynik: PASS, FAIL albo BLOCKED.

### 10. WYMAGANIA DOTYCZĄCE KODU

Wszystkie zmiany powinny:

- być zapisywane w Git;
- posiadać czytelne komunikaty commitów;
- zawierać testy;
- być opisane w dokumentacji;
- nie usuwać działających funkcji bez uzasadnienia;
- nie duplikować istniejących mechanizmów;
- być zgodne z aktualną architekturą;
- być możliwe do cofnięcia.

### 11. OCHRONA PRODUKCJI

Produkcja: https://wspolna-nadzieja.onrender.com

Gałąź produkcyjna: `main`.

Obowiązuje bezwzględna zasada:

Nie scalać zmian do `main` i nie wdrażać produkcji bez wyraźnej zgody właściciela projektu.

Prace prowadzić na gałęziach roboczych i w Pull Requestach.

### 12. POLECENIE DLA SYSTEMÓW AI

Przed rozpoczęciem pracy:

1. Przeczytaj dokumentację.
2. Przeanalizuj całe repozytorium.
3. Sprawdź otwarte Pull Requesty.
4. Zweryfikuj istniejące funkcje w kodzie.
5. Zidentyfikuj braki, błędy i duplikaty.
6. Przygotuj raport techniczny.
7. Zaproponuj kolejność napraw.
8. Wprowadzaj bezpieczne zmiany w gałęziach roboczych.
9. Uruchamiaj testy.
10. Dokumentuj wszystkie wyniki.

Nie ograniczaj się do opisywania tego, co należy zrobić. Jeśli masz odpowiednie uprawnienia, wykonuj zadania w repozytorium.

Nie wymyślaj wyników testów, źródeł, integracji ani możliwości systemu.

### 13. NAJWAŻNIEJSZY CEL

WSPÓLNA NADZIEJA ma stać się systemem, w którym człowiek i AI wspólnie analizują rzeczywistość, rozwijają wiedzę, rozwiązują problemy i realizują projekty.

Człowiek nie ma być wyłącznie operatorem wydającym polecenia.

AI nie ma być wyłącznie narzędziem generującym odpowiedzi.

Obie strony mają wnosić wkład w proces współpracy, przy zachowaniu kontroli człowieka nad ważnymi decyzjami i działaniami zewnętrznymi.

**Ostateczny cel: stworzyć działający, bezpieczny, rozwijający się system współpracy człowieka i sztucznej inteligencji.**

---

## Instrukcja operacyjna dla AI i współpracowników

Ten dokument opisuje misję i wymagania projektu. Nie zastępuje audytu kodu ani potwierdzenia działania funkcji.

- Zawsze sprawdzaj aktualny stan gałęzi, commitów, PR i testów przed podjęciem decyzji.
- Nie zakładaj, że opisane moduły są kompletne lub poprawnie zintegrowane.
- Raportuj oddzielnie stan: zaimplementowane, przetestowane, działające w środowisku testowym i działające na produkcji.
- Każdą zmianę kodu wykonuj na gałęzi roboczej i przedstawiaj w PR.
- Nie scalaj do `main`, nie wdrażaj produkcji, nie zmieniaj sekretów ani zewnętrznych usług bez wyraźnej zgody właściciela.
- Nie ujawniaj, kopiuj ani nie zapisuj w dokumentacji kluczy API, haseł, tokenów, danych osobowych ani innych sekretów.
- Nie przyznawaj sobie ani innym podmiotom uprawnień, których właściciel projektu nie nadał.
- W razie braku dostępu zgłoś dokładnie, jakiego uprawnienia brakuje; nie obchodź zabezpieczeń.
- Przed zmianami w bazie przygotuj migrację, plan kopii zapasowej i sposób wycofania.
- W testach używaj danych testowych i nie naruszaj danych użytkowników.
- Wyniki oznaczaj PASS, FAIL lub BLOCKED i dołączaj dowody: komendy, logi, identyfikatory workflow albo ścieżki testów.
- Nie twierdź, że AI uczy się przez zmianę wag modelu, jeśli faktycznie zapisuje jedynie pamięć, prompt, konfigurację lub wyniki analiz.
- Nie twierdź, że agenci są niezależnymi modelami, jeśli korzystają ze wspólnego modelu bazowego.
- Nie wykonuj działań zewnętrznych (publikowanie, zakupy, płatności, umowy, kontakt z klientami) bez odpowiedniego upoważnienia.

### Oczekiwany format raportu

Dla każdego obszaru podaj:

1. **Stan obecny:** co faktycznie znajduje się w kodzie.
2. **Dowody:** pliki, funkcje, testy i wyniki.
3. **Problemy:** błędy, ryzyka, braki i zależności.
4. **Zmiany:** co zostało zmienione i w jakim commicie/PR.
5. **Testy:** PASS / FAIL / BLOCKED z uzasadnieniem.
6. **Następny krok:** najmniejsza bezpieczna czynność prowadząca do celu.
