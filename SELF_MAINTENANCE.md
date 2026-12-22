# Inżynier Samorozwoju — WSPÓLNA NADZIEJA

## Cel
Automatyczny audyt kodu, testy i przygotowywanie małych, sprawdzonych propozycji poprawek.

## Cykl działania
1. GitHub Actions uruchamia audyt ręcznie, po zmianach w kodzie lub codziennie.
2. Agent sprawdza składnię i uruchamia npm test.
3. Jeśli testy bazowe nie przechodzą, agent nie nakłada poprawki.
4. Jeśli testy przechodzą i skonfigurowano GROQ_API_KEY w GitHub Actions, model analizuje dozwolone pliki.
5. Agent może zaproponować maksymalnie trzy małe zmiany w istniejących plikach.
6. Patch jest walidowany, nakładany w runnerze i ponownie testowany.
7. Tylko poprawka przechodząca testy trafia do osobnej gałęzi i roboczego draft PR.
8. PR nigdy nie jest automatycznie scalany ani wdrażany.

## Wymagane ustawienie
W repozytorium GitHub dodaj sekret Actions:
- GROQ_API_KEY — klucz API Groq.

GITHUB_TOKEN jest dostarczany automatycznie przez GitHub Actions. Workflow nie otrzymuje sekretów Render ani uprawnień do wdrożenia.

## Granice bezpieczeństwa
- Agent nie otrzymuje wartości zmiennych środowiskowych Render.
- Agent nie zmienia workflow, zależności, konfiguracji wdrożenia ani plików sekretów.
- Dozwolone są istniejące pliki JS/HTML/CSS w allowliście skryptu.
- Maksymalnie trzy pliki w jednym patchu; bez tworzenia, usuwania i przenoszenia plików.
- Każda poprawka musi przejść npm test.
- Każda propozycja trafia do draft PR i wymaga przeglądu.
- Produkcyjna gałąź main i usługa Render nie są zmieniane przez agenta.

## Uruchomienie
Po scaleniu modułu do main: GitHub → Actions → Inżynier Samorozwoju → Run workflow.
Audyt cykliczny działa codziennie o 04:23 UTC.

## Ograniczenia pierwszej wersji
To wersja 1: audyt i małe poprawki kodu zakończone PR. Nie jest to nieograniczony agent programistyczny; nie wdraża zmian samodzielnie i nie gwarantuje wykrycia każdego błędu. Testy automatyczne nie zastępują testów przeglądarkowych i Android/PWA.
