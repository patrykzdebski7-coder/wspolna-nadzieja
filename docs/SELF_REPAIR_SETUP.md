# Konfiguracja zapisu poprawek AI do GitHub

Mechanizm samonaprawy najpierw tworzy propozycję i recenzję Doradcy. Zapis do GitHub jest osobnym krokiem po zatwierdzeniu przez właściciela w panelu Agenta.

## Wymagane ustawienie

Usługa Render potrzebuje zmiennej środowiskowej `GITHUB_TOKEN`. W bieżącej kontroli nazw zmiennych produkcyjnej usługi Render nie było tej zmiennej, więc bez jej dodania agent może analizować i przygotowywać propozycje, ale nie utworzy gałęzi ani PR.

## Bezpieczny token

Utwórz Fine-grained Personal Access Token w GitHub:
1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens.
2. Ogranicz dostęp do jednego repozytorium: `patrykzdebski7-coder/wspolna-nadzieja`.
3. Nadaj tylko:
   - Contents: Read and write
   - Pull requests: Read and write
   - Metadata: Read-only (wymagane automatycznie przez GitHub).
4. Ustaw krótki, rozsądny okres ważności i zapisz token w menedżerze haseł.

Nie wklejaj tokenu do czatu, issue, kodu, pliku .env w repozytorium ani logów.

## Dodanie do Render

W panelu Render otwórz usługę Wspólna Nadzieja → Environment i dodaj:
- Key: `GITHUB_TOKEN`
- Value: wygenerowany Fine-grained token.

Zapisanie zmiennej i uruchomienie nowego deploya jest zmianą konfiguracji produkcyjnej. Przed jej wykonaniem należy uzgodnić termin i świadomie zaakceptować deploy. Po deployu sprawdź tylko obecność nazwy zmiennej i działanie endpointu; nigdy nie odczytuj ani nie loguj wartości.

## Granice działania

- Agent tworzy osobną gałąź `ai-repair/*` i Pull Request do skonfigurowanej gałęzi bazowej.
- Agent nie ma endpointu merge ani deploy.
- Właściciel widzi pełną zmianę PRZED/PO i zatwierdza utworzenie PR.
- CI musi przejść; PR wymaga ludzkiego review i merge poza automatycznym mechanizmem.
- Token nie daje agentowi dostępu do Render, bazy danych ani sekretów innych usług.
