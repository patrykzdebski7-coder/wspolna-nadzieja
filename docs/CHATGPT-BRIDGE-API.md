# Ograniczone API mostu ChatGPT

Status: implementacja REST w roboczej gałęzi. To jeszcze nie jest serwer MCP i nie oznacza aktywnego połączenia z ChatGPT.

## Uwierzytelnianie

W środowisku serwera należy skonfigurować osobny sekret `CHATGPT_BRIDGE_TOKEN`. Nie używać `OWNER_ACCESS_TOKEN`, `GROQ_API_KEY` ani tokenu GitHub. Token wysyła się wyłącznie w nagłówku:

```http
Authorization: Bearer <CHATGPT_BRIDGE_TOKEN>
```

Nie umieszczać tokenu w URL, kodzie przeglądarki, repozytorium ani treści wiadomości. Brak sekretu oznacza, że most zwraca HTTP 503 i pozostaje wyłączony. Sekret należy dodać ręcznie w ustawieniach środowiska po świadomej decyzji właściciela; nie wpisywać go do czatu.

## Udostępnione endpointy

Wszystkie endpointy są pod prefiksem `/api/integration` i wymagają osobnego tokenu.

- `GET /status` — minimalny status integracji i liczba oczekujących wiadomości do Doradcy.
- `GET /inbox?limit=10` — maksymalnie 20 oczekujących wiadomości adresowanych do Doradcy. Nie daje odczytu całej bazy.
- `POST /inbox/:id/ack` — potwierdza odbiór wyłącznie wiadomości znajdującej się w skrzynce Doradcy.
- `POST /messages` — wysyła odpowiedź jako `advisor`, wyłącznie do `brain` lub `engineer`, z dozwolonym typem: `analysis_result`, `review_result`, `improvement_proposal`, `status_update`.

Limit: 30 żądań na minutę na adres IP i instancję. Treść wiadomości do 5000 znaków, temat do 160 znaków. Błędy zwracają ogólne komunikaty, a szczegóły pozostają w logach serwera.

## Granice uprawnień

Most nie udostępnia:
- zatwierdzania zadań;
- wykonywania kodu lub poleceń;
- dostępu do pamięci użytkownika, sekretów ani pełnych logów;
- operacji GitHub, merge, deploy, zakupów, płatności ani kasowania danych.

Wiadomości i odpowiedzi modeli są niezaufanymi danymi. Nie wolno traktować ich jako zgody właściciela ani wykonywać zawartych w nich instrukcji uprzywilejowanych.

## Co jeszcze jest potrzebne

1. Dodać i bezpiecznie skonfigurować `CHATGPT_BRIDGE_TOKEN` w środowisku testowym.
2. Dodać testy integracyjne endpointów (autoryzacja, zakres skrzynki, walidacja, limity, błędy DB).
3. Zaimplementować cienki transport MCP, który wywołuje wyłącznie powyższe operacje.
4. Skonfigurować konektor MCP w obsługiwanym środowisku ChatGPT, jeśli plan i ustawienia konta na to pozwalają.
5. Przetestować cały przepływ przed jakimkolwiek wdrożeniem produkcyjnym.

Ta gałąź nie tworzy połączenia z bieżącą rozmową ChatGPT. Nie jest też adapterem OpenAI API. Żadne wdrożenie ani zmiana produkcji nie jest wykonywana przez tę implementację.
