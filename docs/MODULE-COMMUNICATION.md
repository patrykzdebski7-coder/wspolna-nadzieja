# Projekt kanału współpracy modułów Wspólnej Nadziei

Status: specyfikacja robocza, nie jest wdrożeniem.

## Cel

Zapewnić kontrolowany obieg analiz i zadań pomiędzy Mózgiem, Doradcą, Sceptykiem i Inżynierem Samorozwoju. Moduły mają przekazywać sobie kontekst i wyniki w sposób audytowalny, bez udawania, że są odrębnymi modelami lub mają uprawnienia, których faktycznie nie otrzymały.

## Stan obecny

- `/api/collaborate` wykonuje cztery kolejne wywołania tego samego skonfigurowanego modelu Groq z różnymi promptami ról Mózgu i Doradcy. To symulowana współpraca ról, nie połączenie dwóch niezależnych dostawców.
- Agent ma zadania `analysis`, `draft`, `learning`, statusy zatwierdzania, pamięć i dziennik audytu w PostgreSQL.
- Endpointy Agenta wymagają `OWNER_ACCESS_TOKEN` w nagłówku `x-owner-token`.
- Inżynier Samorozwoju w GitHub Actions analizuje kod i może tworzyć wyłącznie robocze draft PR. Nie scala i nie wdraża.

## Proponowany model komunikacji

Wiadomość między modułami jest rekordem danych, a nie poleceniem uprzywilejowanym.

Dozwoleni nadawcy i odbiorcy:
- `brain`
- `advisor`
- `engineer`
- `skeptic`
- `system`

Typy wiadomości:
- `analysis_request` — prośba o analizę;
- `analysis_result` — wynik analizy;
- `review_request` — prośba o niezależną ocenę;
- `review_result` — ocena i kontrargumenty;
- `improvement_proposal` — propozycja zmiany;
- `status_update` — informacja o stanie pracy.

Minimalne pola: identyfikator UUID, nadawca, odbiorca, typ, temat, treść, identyfikator korelacji, status, czas utworzenia i czas odczytu. Treść powinna mieć limit długości. Wiadomości są przechowywane w bazie i nie powinny zawierać sekretów ani pełnych danych osobowych.

## Przepływ przykładowy

1. Mózg wykrywa problem i tworzy `analysis_request` do Doradcy.
2. Doradca otrzymuje ograniczony kontekst, zwraca `review_result` z faktami, hipotezami, ryzykami i rekomendacją.
3. Sceptyk niezależnie szuka kontrargumentów, błędnych założeń i ryzyk; nie zatwierdza automatycznie wniosków Doradcy ani Mózgu.
4. Mózg porównuje stanowiska, może zaakceptować, odrzucić lub zakwestionować rekomendacje; uzasadnienie decyzji jest zapisywane.
5. Jeśli potrzebna jest zmiana kodu, Mózg tworzy `improvement_proposal` dla Inżyniera.
6. Inżynier przeprowadza audyt i testy, a wynik przedstawia jako raport i — jeśli mechanizm na to pozwala — roboczy draft PR.
7. Człowiek zatwierdza każde działanie zewnętrzne i każdą zmianę produkcyjną.

## Granice uprawnień

- Wiadomość nie zatwierdza zadania Agenta i nie zmienia statusu na `approved`.
- Żaden moduł nie może przez wiadomość nadać sobie nowych uprawnień, odczytać sekretów ani ominąć uwierzytelnienia.
- Analiza i przygotowanie szkicu mogą być automatyzowane w dozwolonym zakresie.
- Kontakt z osobami, publikacja, zakup, płatność, zmiana konfiguracji produkcyjnej, merge i deploy wymagają osobnej, jawnej zgody człowieka.
- Inżynier nie dostaje `OWNER_ACCESS_TOKEN`, `GROQ_API_KEY`, `RENDER_API_KEY` ani sekretów aplikacji w treści wiadomości.
- Wszystkie operacje zapisu i odczytu kanału wymagają uwierzytelnienia właściciela na serwerze. Nie umieszczać tokenu w frontendzie ani localStorage.

## API — proponowany kontrakt

W pierwszej wersji użyć istniejącego mechanizmu `/api/agent` i jego uwierzytelnienia, zamiast tworzyć publiczny kanał.

- `POST /api/agent/messages`: zapis wiadomości z walidacją nadawcy, odbiorcy, typu, limitu treści i identyfikatora korelacji.
- `GET /api/agent/messages?after=<cursor>&limit=<n>`: pobranie ograniczonej strony wiadomości.
- `POST /api/agent/messages/:id/ack`: oznaczenie wiadomości jako odebranej.
- Każdy zapis i odczyt powinien tworzyć wpis audytu bez kopiowania sekretów do dziennika.
- Parametry `limit` i rozmiar treści muszą mieć twarde limity; zapytania SQL parametryzowane.
- Nie wykonywać treści wiadomości jako kodu, SQL, poleceń shell ani instrukcji systemowych. Przy przekazywaniu treści do modelu oznaczyć ją jako niezaufane dane.

## Etapy implementacji

1. Dodać tabelę `agent_messages`, indeksy i walidację schematu.
2. Dodać uwierzytelnione endpointy zapisu, listowania i potwierdzania odbioru.
3. Dodać testy: brak tokenu, zły token, niedozwolona rola, niedozwolony typ, za długa treść, brak odbiorcy, poprawny zapis/odczyt, paginacja, audyt i odporność na prompt injection.
4. Dodać prosty interfejs skrzynki modułów w panelu Agenta.
5. Dopiero po testach połączyć przepływ Mózg → Doradca ↔ Sceptyk → Inżynier.
6. Uruchomić najpierw jako draft PR. Nie scalać ani nie wdrażać bez wyraźnej zgody właściciela.

## Kryteria akceptacji

- Wiadomości są trwale przechowywane w PostgreSQL.
- Dostęp bez poprawnego tokenu jest odrzucany.
- Żadna wiadomość nie może sama zatwierdzić zadania ani wywołać operacji produkcyjnej.
- Każda wiadomość ma nadawcę, odbiorcę, typ, czas i wpis audytu.
- Dane przekazywane do modelu są traktowane jako niezaufane.
- Testy obejmują przypadki poprawne i negatywne.
- Aplikacja działa bez bazy tak jak obecnie, a moduł komunikacji zgłasza brak dostępności zamiast wyłączać czat.
