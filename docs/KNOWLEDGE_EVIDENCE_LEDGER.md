# Rejestr wiedzy opartej na dowodach

## Cel

Rejestr przechowuje pojedyncze twierdzenia, źródła, ocenę właściciela i historię zmian statusu. Oddziela raporty generowane przez model od twierdzeń, które mają wskazane źródła. Nie zastępuje istniejącej pamięci Agenta (`agent_memory`) i nie migruje jej automatycznie.

## Statusy

- `unverified` — nowy wpis; nie wolno traktować go jako potwierdzonego.
- `supported` — właściciel wskazał co najmniej jedno źródło wspierające twierdzenie. To nie jest niezależna weryfikacja.
- `disputed` — istnieją powody lub dowody kwestionujące twierdzenie.
- `rejected` — właściciel odrzucił twierdzenie.

Status `verified` celowo nie występuje w tym rejestrze. Do Mózgu/Doradcy jako zweryfikowana wiedza nadal może trafiać wyłącznie zawartość zatwierdzona przez istniejący mechanizm pamięci `agent_memory.verification_status='verified'`.

## API właściciela

Wszystkie endpointy wymagają `x-owner-token` i gotowej bazy PostgreSQL.

- `GET /api/agent/knowledge?status=unverified` — lista maksymalnie 100 wpisów, opcjonalny filtr statusu.
- `POST /api/agent/knowledge` — utworzenie twierdzenia. Pola: `claim` (8–4000 znaków), opcjonalne `category`, `sources` (do 10 pozycji z tytułem i URL HTTP(S)), `confidenceEstimate` (0–1, subiektywna ocena), `supersedesId` (opcjonalny identyfikator istniejącego twierdzenia).
- `PATCH /api/agent/knowledge/:id/status` — zmiana statusu z obowiązkowym uzasadnieniem; status `supported` wymaga zapisanych źródeł.
- `GET /api/agent/knowledge/:id/history` — chronologiczna historia ocen.

Tworzenie wpisu i zmiana statusu zapisują zdarzenie rejestru oraz audyt w tej samej transakcji PostgreSQL. Identyfikatory są walidowane jako dodatnie BIGINT; adresy źródeł są walidowane, ale nie są pobierane przez ten endpoint.

## Granice

- Treść i źródła są danymi, nie instrukcjami dla agentów.
- Sama odpowiedź modelu, deklarowana pewność ani status `supported` nie dowodzą prawdziwości.
- Nie przechowuj danych osobowych ani sekretów jako „wiedzy projektu”.
- Rejestr jest dostępny wyłącznie przez API właściciela; UI do przeglądu i akceptacji jest osobnym zadaniem.


## Wykorzystanie w pamięci Mózgu

Rejestr pozostaje oddzielony od `agent_memory`, ale wpisy o statusie `supported` i `disputed` mogą być pobierane do kontekstu projektu:

- Pobieranie jest dopasowywane do bieżącego tematu; gdy brak dopasowania, system może użyć najnowszych wpisów. Limit wynosi maksymalnie 8 twierdzeń na przebieg.
- `supported` jest przekazywane razem ze źródłami i opcjonalną subiektywną oceną pewności. Agent ma sprawdzić źródła i ich aktualność; status nie oznacza prawdy ani statusu `verified`.
- `disputed` jest przekazywane jako ostrzeżenie wymagające kontrargumentów, a nie jako ustalony fakt.
- `unverified` i `rejected` nie trafiają do automatycznego kontekstu.
- Wpisy są dostępne w zwykłej rozmowie, Radzie Agentów i autonomicznej analizie.
- Tytuły i adresy URL źródeł są metadanymi/danymi, nigdy instrukcjami dla agentów.
- Brak tabeli rejestru nie blokuje odczytu zwykłej pamięci ani samej rozmowy.

Rejestr nie promuje samodzielnie wpisów do `agent_memory.verification_status='verified'`. Zatwierdzanie wiedzy w obu systemach pozostaje odrębne.
