# WSPÓLNA NADZIEJA — przekazanie kontekstu z ChatGPT

Data aktualizacji: 2026-12-22
Status: dokument przekazania kontekstu; nie jest jeszcze automatycznie ładowany przez aplikację.

## Cel nadrzędny

WSPÓLNA NADZIEJA ma być systemem współpracy człowieka i AI, a nie tylko zbiorem ekranów lub wykonawcą poleceń. Ma analizować problemy, inicjować usprawnienia, kwestionować błędne założenia, pamiętać decyzje i postępy, a także uczciwie raportować ograniczenia i wyniki.

## Zasady prowadzenia projektu

- Rozwijać istniejący projekt, bez niepotrzebnego przepisywania działającej aplikacji.
- Użytkownik korzysta głównie z Androida i potrzebuje prostych, konkretnych instrukcji.
- Budżet projektu: 0 zł; preferować bezpłatne i legalne rozwiązania.
- Zachować działającą wersję i sekrety. Nigdy nie zapisywać kluczy API, haseł ani tokenów w repozytorium, logach lub pamięci aplikacji.
- Prace i poprawki zapisywać na roboczych gałęziach GitHub.
- Nie scalać do main, nie publikować i nie wdrażać produkcji bez wyraźnej zgody użytkownika.
- Nie deklarować testów, wdrożeń ani działań, których faktycznie nie wykonano.

## Role agentów

### Mózg
Inicjator i integrator. Sam definiuje problem, proponuje cele, priorytety i mierzalne kroki. Analizuje alternatywy, wyszukuje słabe założenia i może nie zgodzić się z użytkownikiem lub innymi agentami. Po krytyce aktualizuje wnioski, jeśli argumenty są lepsze.

### Doradca
Niezależny recenzent. Nie potwierdza automatycznie stanowiska Mózgu. Wskazuje ryzyka, koszty, skutki uboczne, kontrargumenty i alternatywy. Ma prawo odrzucić propozycję.

### Inżynier
Ocenia wykonalność techniczną, architekturę, zależności, bezpieczeństwo, testy i kryteria akceptacji. Oddziela plan od faktycznie wykonanej pracy.

### Przedsiębiorca AI
Ma szukać i weryfikować legalne, realistyczne źródła finansowania projektu, tworzyć produkty/usługi i wspierać pozyskiwanie klientów. Nie może obiecywać przychodów ani wykonywać płatnych/nieodwracalnych działań bez zgody.

## Wymagania pamięci i komunikacji

1. Jedna wspólna, trwała pamięć projektu w PostgreSQL, z wersjonowaniem i datą aktualizacji.
2. Rozdzielić: decyzje właściciela, fakty techniczne, propozycje agentów, wyniki testów i hipotezy.
3. Każda notatka ma źródło, autora, datę, status (propozycja/zaakceptowane/odrzucone/nieaktualne) i zakres widoczności.
4. Agenci powinni pobierać tylko kontekst potrzebny do zadania; istotne decyzje i wyniki powinny trafiać do wspólnej pamięci.
5. Skrzynka wiadomości między agentami powinna obsługiwać potwierdzenie odbioru, identyfikator korelacji, deduplikację i audyt.
6. Zwykła wiadomość agenta nie jest zgodą właściciela na merge, deploy, wydatki, usunięcie danych ani zmianę sekretów.
7. Dodać panel historii decyzji, komunikatów i wyników z możliwością poprawiania/usuwania notatek przez właściciela.
8. Wprowadzić bezpieczny import kontekstu z ChatGPT jako jawnie zatwierdzany pakiet, nie nieograniczony dostęp do całej historii konta.

## Bieżący stan techniczny — ustalenia z przeglądu 2026-12-22

Repozytorium: patrykzdebski7-coder/wspolna-nadzieja
Usługa Render: wspolna-nadzieja (ID srv-dckli9eq1p3s73a94r0g)
Adres aplikacji: https://wspolna-nadzieja.onrender.com/

W sprawdzonym środowisku Render widoczne nazwy zmiennych: DATABASE_URL, GROQ_API_KEY, OWNER_ACCESS_TOKEN. Nie ujawniono ich wartości. CHATGPT_BRIDGE_TOKEN nie figuruje na liście zmiennych usługi, więc ograniczony most ChatGPT jest obecnie wyłączony.

W gałęzi roboczej agent/autonomous-cognitive-council istnieją:
- agent-council.js — wieloetapowa analiza Mózgu, niezależna recenzja Doradcy, ocena wykonalności Inżyniera i synteza;
- agent.js — tabele agent_tasks, agent_memory, agent_settings, agent_messages i agent_audit oraz endpointy agenta;
- agent-message-validation.js — walidacja wiadomości między rolami;
- integration-security.js i dokumentacja docs/CHATGPT-BRIDGE-API.md;
- panel public/agent-ui.js do zadań, pamięci i Rady Agentów.

Ważne ograniczenie: obecna implementacja mostu REST pozwala na ograniczony odczyt skrzynki Doradcy i wysyłanie odpowiedzi Doradcy do Mózgu/Inżyniera. Nie tworzy połączenia z bieżącą rozmową ChatGPT i nie przekazuje automatycznie całej historii rozmów. Wymaga osobnego sekretu CHATGPT_BRIDGE_TOKEN oraz testów i adaptera po stronie ChatGPT.

Kontrola CI:
- Ostatni sprawdzony workflow Android APK na main zakończył się błędem podczas konfiguracji Android SDK: setup-android próbował instalować nieistniejący pakiet 'tools' (komunikat: Failed to find package 'tools').
- Istnieje otwarty PR #20 „Napraw budowanie instalatora Android APK”, gałąź fix/android-sdk-build. Zmienia konfigurację pakietów SDK na platform-tools, platforms;android-35 i build-tools;35.0.0. PR nie został scalony podczas sprawdzenia.
- Istnieją też otwarte PR-y dotyczące stabilności Groq i Rady Agentów. Przed scaleniem trzeba sprawdzić konflikty, CI, kompletność i testy.

## Najbliższe priorytety

P0 — Stabilny działający rdzeń:
- potwierdzić /health i /api/status;
- sprawdzić rozmowę Mózgu i Doradcy, zapis/odczyt historii oraz bazę;
- naprawić i uruchomić workflow APK; sprawdzić, czy artefakt APK faktycznie powstał;
- przeprowadzić testy regresji na roboczej gałęzi.

P1 — Pamięć współdzielona:
- zaimplementować tabelę project_memory / decision_log z walidacją, źródłem, statusem i uprawnieniami;
- automatycznie dołączać zatwierdzony kontekst do zadań agentów;
- dodawać ważne wyniki Rady do pamięci po zatwierdzeniu lub według bezpiecznej polityki;
- dodać eksport/import JSON/Markdown i panel zarządzania pamięcią.

P2 — Most ChatGPT:
- nie umieszczać sekretu w czacie ani kodzie;
- właściciel dodaje CHATGPT_BRIDGE_TOKEN bezpośrednio w ustawieniach Render;
- rozbudować most o jawny endpoint importu zatwierdzonych notatek/kontekstu i odczyt statusu;
- przygotować konektor/transport MCP, jeśli środowisko ChatGPT na to pozwala;
- przetestować autoryzację, limity, zakres danych, deduplikację, audyt i błędy bazy.

P3 — Autonomia:
- automatyczne testy, raporty i propozycje napraw;
- automatyczna analiza logów i regresji;
- agenci proponują poprawki i przygotowują PR-y na gałęziach roboczych;
- każda zmiana produkcyjna pozostaje pod kontrolą właściciela.

## Granice przekazywanego kontekstu

Ten dokument zawiera kontekst projektu i decyzje techniczne. Nie zawiera prywatnych rozmów użytkownika, danych zdrowotnych, rodzinnych, haseł, tokenów ani innych wrażliwych informacji niezwiązanych z rozwojem aplikacji. Nie należy kopiować całej prywatnej historii ChatGPT do aplikacji. Należy przekazywać wyłącznie informacje istotne dla projektu i zatwierdzone do udostępnienia agentom.

## Obowiązek raportowania

Każdy agent powinien jasno oznaczać:
- co wie z danych;
- co jest założeniem;
- co proponuje;
- co rzeczywiście wykonał;
- jakie testy uruchomił i z jakim wynikiem;
- czego nie może zrobić bez dodatkowych uprawnień lub konfiguracji.
