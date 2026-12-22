# Most ChatGPT — Wspólna Nadzieja

Status: projekt integracji. Ten dokument nie oznacza, że połączenie z ChatGPT jest już aktywne.

## Cel

Umożliwić kontrolowaną współpracę Wspólnej Nadziei z zewnętrznym asystentem AI. Integracja ma pozwalać na przekazywanie ograniczonych zadań, odbiór wyników i zachowanie historii. Nie może udawać, że aplikacja ma dostęp do bieżącej rozmowy ChatGPT ani do abonamentu użytkownika.

## Dwa różne sposoby integracji

### A. ChatGPT jako klient narzędzi MCP

Wspólna Nadzieja udostępniałaby uwierzytelniony serwer MCP przez HTTPS. ChatGPT mógłby wywoływać wyłącznie jawnie udostępnione narzędzia, np.:

- `get_project_status` — status projektu i otwartych propozycji;
- `list_module_messages` — ograniczona lista wiadomości;
- `send_module_message` — zapis wiadomości do wybranego modułu;
- `create_analysis_task` — utworzenie zadania analitycznego wymagającego zatwierdzenia, jeśli ma skutki wykraczające poza samą analizę.

Ważne: dostępność własnych zewnętrznych konektorów MCP zależy od planu i ustawień ChatGPT. Samo wdrożenie serwera MCP nie łączy automatycznie tej aplikacji z każdą rozmową ChatGPT. Nie wolno zakładać, że konto Free może dodać taki konektor.

### B. Model API wywoływany przez aplikację

Serwer aplikacji może wywoływać model przez API dostawcy (np. OpenAI API), używając sekretu przechowywanego wyłącznie po stronie serwera. To osobne rozliczenie API — nie korzysta automatycznie z abonamentu ChatGPT i nie jest tym samym co rozmowa z asystentem w aplikacji ChatGPT.

Ten tryb może dać Mózgowi dodatkowego recenzenta AI, ale należy go nazywać „zewnętrznym recenzentem API”, a nie „tą rozmową ChatGPT”.

## Zalecana architektura

1. Istniejący kanał `agent_messages` jest kolejką danych i historią, a nie mechanizmem nadawania uprawnień.
2. Adapter dostawcy AI działa wyłącznie po stronie serwera. Klucze API nigdy nie trafiają do frontendu, bazy wiadomości ani promptów.
3. Router zadań przyjmuje wyłącznie jawnie określone typy zadań i ograniczone pola wejściowe.
4. Wyniki zewnętrznego modelu zapisuje się jako odpowiedzi modułu `advisor` z oznaczeniem źródła, modelu, czasu i identyfikatora korelacji.
5. Odpowiedź modelu jest niezaufaną treścią. Nie może być wykonywana jako kod, SQL, polecenie systemowe ani zgoda na operację.
6. Inżynier może analizować i proponować zmiany w osobnym PR. Merge, deploy, zmiana sekretów, płatności i publikacja wymagają osobnej zgody człowieka.

## Minimalne narzędzia MCP — przyszły kontrakt

### `get_project_status()`

Zwraca wyłącznie bezpieczne metadane: nazwę projektu, status bazy, wersję aplikacji, liczbę zadań według statusu i odnośniki do PR. Nie zwraca sekretów, pełnych logów ani danych osobowych.

### `list_module_messages(limit, after)`

Zwraca maksymalnie 50 wiadomości, z ograniczeniem długości pól i paginacją stabilnym kursorem. Domyślnie pomija treści oznaczone jako wrażliwe.

### `send_module_message(recipient, type, topic, content, correlationId)`

Zapisuje wiadomość po walidacji. Nie zatwierdza zadań i nie uruchamia operacji zewnętrznych.

### `create_analysis_task(title, description)`

Tworzy wyłącznie zadanie analityczne w statusie oczekującym. Nie może samo zatwierdzić ani wykonać zadania.

## Uwierzytelnianie i bezpieczeństwo

- HTTPS wymagane.
- Token dostępu przechowywany po stronie konektora/serwera, nigdy w kodzie przeglądarki.
- Osobny, odwoływalny token dla integracji; nie używać `OWNER_ACCESS_TOKEN` jako tokenu MCP.
- Minimalny zakres uprawnień: odczyt statusu i komunikatów oraz zapis komunikatu.
- Rate limit, limity rozmiaru, walidacja schematu, audyt wywołań.
- Ochrona przed replay i nadużyciem tokenu; rotacja i unieważnianie.
- Dane zwracane z GitHub, Render, wiadomości i logów traktować jako niezaufane.
- Nigdy nie ujawniać `GROQ_API_KEY`, `RENDER_API_KEY`, `OWNER_ACCESS_TOKEN`, `OPENAI_API_KEY` ani innych sekretów.
- Żadne narzędzie MCP nie może wykonywać merge, deploy, usuwać danych, zmieniać sekretów ani płacić.

## Kolejność wdrożenia

1. Ustabilizować i przetestować API wiadomości w PR #25.
2. Dodać oddzielny token integracyjny, jego rotację i ograniczony zakres.
3. Dodać serwer MCP z tylko czterema narzędziami wymienionymi wyżej.
4. Dodać testy autoryzacji, zakresów, limitów, błędów, paginacji i prompt injection.
5. Zweryfikować możliwości dodania własnego konektora w koncie ChatGPT użytkownika. Jeśli plan nie obsługuje konektorów MCP, nie obiecywać bezpośredniego połączenia.
6. Opcjonalnie dodać osobny adapter API dla drugiego modelu — wyłącznie po świadomym skonfigurowaniu klucza i budżetu.
7. Uruchomić integrację najpierw na środowisku testowym. Produkcja pozostaje nietknięta do wyraźnej zgody.

## Kryteria ukończenia

- Integracja jest opisana zgodnie z rzeczywistymi możliwościami planu i dostawcy.
- Żaden sekret nie jest przesyłany do klienta ani zapisywany w treści wiadomości.
- Zewnętrzny asystent może odczytać wyłącznie jawnie dozwolone dane.
- Każde wywołanie jest uwierzytelnione, limitowane i audytowane.
- Wynik AI nie może sam zatwierdzić ani wykonać działania.
- Testy negatywne potwierdzają odmowę dostępu do operacji uprzywilejowanych.
- Brak automatycznego merge i deploy.
