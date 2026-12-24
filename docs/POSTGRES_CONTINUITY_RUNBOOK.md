# Plan ciągłości PostgreSQL — WSPÓLNA NADZIEJA

**Stan dokumentu:** instrukcja operacyjna; nie oznacza, że kopia została wykonana ani że baza została zmigrowana.  
**Migawka audytu:** 2026-12-23.  
**Zasada:** nie zmieniać produkcyjnego `DATABASE_URL`, nie usuwać starej bazy i nie ujawniać sekretów, dopóki kopia nie zostanie odtworzona i zweryfikowana.

## Dlaczego to pilne

Odczyt bieżącego stanu Render 2026-12-23 potwierdził: baza `wspolna-nadzieja-db` (database `wspolna_nadzieja_db`), plan Free, region Frankfurt, PostgreSQL 18, status `available`, limit 1 GB, pusta IP allowlist i data wygaśnięcia **2027-01-21 02:45:51 UTC**. Audyt wskazuje brak backupów zarządzanych dla Free. Datę trzeba ponownie potwierdzić w panelu Render przed planowaniem migracji. Próba read-only SQL przez integrację Render nie powiodła się z powodu pustej allowlisty; nie dodano adresów integracji ani nie zmieniono zabezpieczeń. Wykonanie `pg_dump` z zewnątrz będzie wymagało czasowego dopuszczenia zaufanego adresu IP albo innej zatwierdzonej ścieżki dostępu.

Zgodnie z dokumentacją Render darmowa baza PostgreSQL wygasa po 30 dniach. Po wygaśnięciu jest niedostępna; jest 14-dniowy okres na upgrade, po którym Render usuwa bazę wraz z danymi. Free nie obsługuje backupów ani point-in-time recovery. Nie należy traktować 14-dniowego okresu jako czasu na zaplanowaną migrację.

Źródła:
- https://render.com/docs/free
- https://render.com/docs/postgresql-backups

## Decyzja właściciela

Przed terminem należy wybrać jedną ścieżkę:

1. **Upgrade obecnej bazy** przed wygaśnięciem — zachowuje istniejącą instancję; sprawdzić aktualną cenę i warunki w panelu.
2. **Migracja do nowej bazy PostgreSQL** — wykonać logiczny eksport, odtworzyć go do pustej bazy docelowej i przetestować aplikację przed przełączeniem.
3. **Migracja do innego dostawcy** — zachować PostgreSQL i przeprowadzić ten sam cykl eksportu, odtworzenia oraz testów.

Nie wybierać planu płatnego ani dostawcy bez świadomej decyzji właściciela. Nie usuwać starej bazy przed potwierdzeniem działania nowej. Render dopuszcza tylko jedną aktywną darmową bazę Postgres na workspace; dlatego druga darmowa baza w tym samym workspace nie jest ścieżką migracji równoległej. Jeśli stara baza ma pozostać dostępna do czasu testów, nowy cel musi spełniać aktualne ograniczenia Render (np. właściwy plan) albo być poza tym limitem. Nie usuwaj starej bazy po to, by obejść limit, zanim eksport i jego próbne odtworzenie zostaną potwierdzone.

## Etap A — przygotowanie eksportu

1. Otworzyć Render Dashboard i ponownie sprawdzić nazwę bazy, status, datę wygaśnięcia, region, wersję PostgreSQL i wykorzystanie przestrzeni.
2. Zainstalować klienta PostgreSQL zgodnego z główną wersją serwera; potrzebne są `pg_dump`, `pg_restore` i `psql`.
3. W Render Dashboard pobrać **External Database URL**. Użyć go tylko lokalnie do wykonania eksportu. Nie wklejać go do czatu, issue, logów, repozytorium ani pliku konfiguracyjnego.
4. Jeżeli połączenie zewnętrzne jest blokowane przez IP allowlist, dodać wyłącznie zaufany bieżący adres IP na czas eksportu. Nie otwierać bazy dla `0.0.0.0/0`; po zakończeniu usunąć tymczasowy wpis.
5. W terminalu Bash wykonać:

```bash
umask 077
read -rsp "External DATABASE URL: " DATABASE_URL
echo
pg_dump --dbname="$DATABASE_URL" --format=custom --no-owner --no-acl \
  --file="wspolna-nadzieja-$(date -u +%Y%m%dT%H%M%SZ).dump"
unset DATABASE_URL
```

6. Sprawdzić, czy plik istnieje i nie ma zerowego rozmiaru. Zweryfikować, że archiwum jest czytelne:

```bash
pg_restore --list wspolna-nadzieja-YYYYMMDDTHHMMSSZ.dump
sha256sum wspolna-nadzieja-YYYYMMDDTHHMMSSZ.dump
```

Zachować plik i sumę SHA-256 w bezpiecznym miejscu poza Render. Nie przechowywać jedynej kopii na efemerycznym dysku usługi.

> Jeśli `pg_dump` zgłasza błąd, nie uznawać eksportu za wykonany. Zachować komunikat bez danych połączenia, poprawić przyczynę i powtórzyć eksport.

## Opcjonalna ścieżka eksportu na Androidzie (Termux)

Jeśli eksport ma być wykonany z telefonu z Androidem:

1. Zainstalować Termux wyłącznie z oficjalnego F-Droid albo oficjalnego GitHub projektu Termux. Nie pobierać APK z przypadkowych stron. Wersja Google Play jest osobną, eksperymentalną gałęzią.
   - https://f-droid.org/packages/com.termux/
   - https://github.com/termux/termux-app
2. Otworzyć Termux i zaktualizować pakiety oraz zainstalować klienta PostgreSQL i narzędzia sum kontrolnych:

```bash
pkg update && pkg upgrade -y
pkg install postgresql coreutils -y
pg_dump --version
pg_restore --version
```

3. Sprawdzić, czy `pg_dump` ma wersję 18 lub nowszą niż serwer. Dla tej bazy Render PostgreSQL 18 preferowany jest klient PostgreSQL 18.
4. Wykonać eksport poleceniami z etapu A. Plik powstanie w prywatnym katalogu Termux (`$HOME`), a `umask 077` ograniczy jego uprawnienia. Zapewnić wystarczająco dużo wolnego miejsca w telefonie.
5. Nie wklejać External Database URL do wiadomości ani notatek. Po eksporcie sprawdzić archiwum przez `pg_restore --list` i zapisać sumę SHA-256.
6. Jeśli Render wymaga IP allowlist, dodać tylko aktualny publiczny adres sieci telefonu na czas eksportu. Sieć komórkowa może zmienić adres IP; po eksporcie usunąć wpis z allowlisty.
7. Zachować kopię poza samym Termux (np. w bezpiecznym, szyfrowanym miejscu). Sam katalog prywatny Termux nie jest kopią zapasową na wypadek odinstalowania aplikacji lub utraty telefonu.

Termux jest terminalem na Androidzie; nie wymaga uruchamiania lokalnego serwera PostgreSQL. Pakiet `postgresql` zawiera narzędzia klienta, w tym `pg_dump` i `pg_restore`. Źródło pakietu: https://github.com/termux/termux-packages/tree/master/packages/postgresql

## Etap B — odtworzenie próbne

1. Utworzyć pustą bazę docelową w wybranym planie/dostawcy. Nie odtwarzać do bazy zawierającej ważne dane.
2. Wykonać odtworzenie bez opcji czyszczących istniejące obiekty:

```bash
read -rsp "Target DATABASE URL: " TARGET_DATABASE_URL
echo
pg_restore --dbname="$TARGET_DATABASE_URL" --verbose --no-owner --no-acl \
  wspolna-nadzieja-YYYYMMDDTHHMMSSZ.dump
unset TARGET_DATABASE_URL
```

3. Jeśli odtworzenie nie powiedzie się, nie przełączać aplikacji. Zdiagnozować wersję PostgreSQL, rozszerzenia, uprawnienia i błędy odtworzenia.
4. Zweryfikować bazę docelową: obecność tabel i indeksów, liczbę rekordów w kluczowych tabelach, dostępność schematu agenta, pamięci, zadań, wiadomości i audytu. Porównać wyniki ze starą bazą, o ile nadal jest dostępna.
5. Przetestować odtworzenie aplikacji na kopii/środowisku testowym. Sprawdzić co najmniej `/health`, `/api/status`, odczyt pamięci oraz bezpieczny test zapisu/odczytu. Nie uruchamiać testów destrukcyjnych na bazie produkcyjnej.

## Etap C — przełączenie aplikacji

Dopiero po pozytywnym odtworzeniu i testach:

1. W Render Dashboard zaktualizować `DATABASE_URL` usługi do **Internal Database URL** nowej bazy, jeśli usługa i baza są w tym samym regionie i Render dopuszcza połączenie prywatne. W innym przypadku użyć właściwego adresu zgodnie z konfiguracją dostawcy.
2. Nie zmieniać ani nie ujawniać `GROQ_API_KEY`, `OWNER_ACCESS_TOKEN` ani `AGENT_SCHEDULE_TOKEN`. Jeżeli są w linked environment group, zachować istniejące powiązanie.
3. Wykonać kontrolowany deploy/restart i sprawdzić logi startowe, `/health`, `/api/status`, rozmowę oraz odczyt pamięci.
4. Potwierdzić, że nowe wpisy trafiają do nowej bazy, a audyt zapisuje zdarzenia.
5. Zachować starą bazę i kopię eksportu do czasu zakończenia weryfikacji. Nie usuwać starej instancji automatycznie ani w ramach tego runbooka.

## Kryteria zakończenia

- [ ] Data wygaśnięcia potwierdzona w panelu.
- [ ] Eksport wykonany bez błędów.
- [ ] Archiwum sprawdzone przez `pg_restore --list`; suma SHA-256 zapisana.
- [ ] Kopia znajduje się poza Render i jest dostępna do odczytu.
- [ ] Odtworzenie do pustej bazy zakończone sukcesem.
- [ ] Kluczowe tabele, indeksy i dane zweryfikowane.
- [ ] Aplikacja przetestowana na bazie docelowej.
- [ ] `DATABASE_URL` przełączony świadomie i aplikacja działa.
- [ ] Tymczasowy wpis IP allowlist usunięty, jeśli był dodany.
- [ ] Stara baza nie została usunięta przed potwierdzeniem nowej.

## Granice i bezpieczeństwo

- Ten dokument nie wykonuje eksportu, migracji, zmiany sekretów ani deployu.
- Nigdy nie zapisuj connection stringów, tokenów ani haseł w repozytorium lub logach.
- Nie wykonuj `pg_restore --clean` ani `--if-exists` na bazie zawierającej dane, które mają zostać zachowane.
- Nie traktuj zielonego statusu CI jako dowodu, że kopia produkcyjnej bazy istnieje lub jest odtwarzalna.
- Kopia jest wiarygodna dopiero po próbnym odtworzeniu i weryfikacji danych.
