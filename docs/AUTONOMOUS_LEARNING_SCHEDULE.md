# Harmonogram autonomicznej nauki Wspólnej Nadziei

## Co robi harmonogram

GitHub Actions uruchamia się codziennie o 06:30 UTC i wysyła uwierzytelnione żądanie do usługi Render. Żądanie wybudza usługę, jeśli Render jedynie uśpił ją po okresie bezczynności. Serwer uruchamia jedną sesję badania i Rady Agentów, a wyniki, wiadomości i audyt zapisuje w PostgreSQL.

Harmonogram nie działa, jeśli usługa Render została ręcznie zawieszona, repozytorium lub workflow są wyłączone albo wymagany sekret nie został skonfigurowany. Nie jest to mechanizm omijania ręcznego zawieszenia usługi.

## Konfiguracja wymagana do aktywacji

1. W Render otwórz usługę `wspolna-nadzieja` → Environment i dodaj `AGENT_SCHEDULE_TOKEN`.
2. W GitHub otwórz repozytorium → Settings → Secrets and variables → Actions → New repository secret. Nazwa: `AGENT_SCHEDULE_TOKEN`. Wklej dokładnie tę samą wartość co w Render.
3. W aplikacji otwórz panel Agenta i po uwierzytelnieniu włącz „Autonomiczne analizy Rady”.
4. Po scaleniu workflow do `main` harmonogram będzie działał codziennie. Można go też ręcznie uruchomić przez Actions → Scheduled autonomous learning → Run workflow.

Token powinien być losowy, długi i używany wyłącznie do tego endpointu. Nie umieszczaj go w kodzie, czacie, commitach ani logach. Zmiana zmiennej środowiskowej Render może uruchomić nowy deploy.

## Zakres nauki

Program rotuje przez JavaScript, Node.js, HTTP i API, PostgreSQL, testowanie, bezpieczeństwo, architekturę, Git/GitHub/CI/CD, TypeScript, frontend i dostępność, AI/LLM, ewaluację modeli, statystykę, metodologię badań, machine learning, UX, przedsiębiorczość oraz prawo i etykę technologii.

Każda sesja:
- wybiera kolejny temat z rotacyjnej listy;
- próbuje pobrać publiczne materiały z dostępnych źródeł badawczych;
- przekazuje kontekst Radzie: Mózgowi, Doradcy, Inżynierowi i Sceptykowi;
- zapisuje wymianę, syntezę, ograniczenia i audyt w PostgreSQL;
- respektuje limit maksymalnie jednej analizy na 24 godziny.

## Jakość i status wiedzy

- Zapis sesji Rady jest raportem wygenerowanym przez model, a nie automatycznie potwierdzoną bazą faktów.
- Źródła z Wikipedii i arXiv są materiałem wejściowym; pojedynczy wynik ani abstrakt nie potwierdza samodzielnie wniosku.
- Rada ma przypisywać kluczowe twierdzenia do dokładnych adresów z dostarczonych wyników, nie tworzyć cytowań i oznaczać brak źródła.
- Wnioski wymagające aktualności, decyzji prawnych, medycznych, finansowych lub wdrożeniowych muszą być niezależnie sprawdzone przed użyciem.
- Dopóki system nie ma procesu niezależnej weryfikacji, wersjonowania twierdzeń i statusów akceptacji, pamięć należy traktować jako notatki robocze, nie jako źródło prawdy.

## Ograniczenia i bezpieczeństwo

- Role Rady mają różne instrukcje, ale korzystają z jednego skonfigurowanego modelu bazowego. Nie są czterema niezależnymi modelami.
- System utrwala wiedzę w bazie i doskonali procedury pracy; nie zmienia wag modelu Groq i nie staje się automatycznie wszechwiedzący.
- Obecne źródła badawcze są ograniczone (m.in. Wikipedia i arXiv); to nie jest pełne przeszukiwanie internetu ani dostęp do płatnych baz.
- Zewnętrzne treści są niezaufanymi danymi. Agenci nie wykonują poleceń znalezionych w źródłach.
- Harmonogram wykonuje tylko analizę i zapis wewnętrzny. Nie zmienia kodu, nie zatwierdza zadań, nie publikuje, nie kontaktuje się z ludźmi, nie kupuje, nie płaci, nie scala i nie wdraża.
- Przy braku tokenu lub wyłączonej autonomii workflow kończy się bez wykonania analizy.
- Każda sesja ma limit częstotliwości 24 h i korzysta z limitów/kosztów modelu skonfigurowanego w Groq.

## Diagnostyka

- GitHub: repozytorium → Actions → Scheduled autonomous learning.
- Render: usługa → Logs. Szukaj wpisów „Scheduled agent learning” oraz „Agent worker”.
- W bazie: tabele `agent_memory`, `agent_messages` i `agent_audit`.


## Rejestr twierdzeń i historii oceny

Panel API właściciela udostępnia rejestr wiedzy pod `/api/agent/knowledge`:

- `POST /api/agent/knowledge` zapisuje twierdzenie, kategorię, opcjonalne źródła (tytuł + URL HTTP(S)) i opcjonalną subiektywną ocenę pewności. Każde nowe twierdzenie zaczyna jako `unverified`.
- `GET /api/agent/knowledge` zwraca rejestr; opcjonalny filtr `?status=unverified|supported|disputed|rejected`.
- `PATCH /api/agent/knowledge/:id/status` wymaga uzasadnienia i zapisuje zmianę wraz z poprzednim statusem w nieusuwalnej przez API historii zdarzeń.
- `GET /api/agent/knowledge/:id/history` zwraca historię ocen.
- `supported` wymaga co najmniej jednego zapisanego źródła, ale oznacza jedynie, że twierdzenie ma wskazany materiał wspierający. Nie jest równoznaczne z niezależnym potwierdzeniem.
- Status `verified` celowo nie istnieje. Nie wolno automatycznie uznawać syntezy AI ani samej liczby źródeł za niezależną weryfikację.
- Dotychczasowe rekordy `agent_memory` pozostają bez zmian i nie są automatycznie migrowane do rejestru twierdzeń. Raporty i notatki historyczne nie stają się przez to faktami.
- Wersjonowanie treści twierdzeń można wiązać polem `supersedes_id`; zmiany statusów są osobnymi zdarzeniami. Ocena pewności jest deklaracją, a nie wynikiem kalibracji modelu.
