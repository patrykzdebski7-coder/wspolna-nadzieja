# Bezpieczna kopia PostgreSQL z Androida (Termux)

Ten runbook opisuje **kopię logiczną** bazy Wspólnej Nadziei bez udostępniania hasła, adresu bazy ani tokenów w rozmowie lub repozytorium.

> Ważne: samo utworzenie pliku nie oznacza, że kopia jest poprawna. Za kopię uznajemy dopiero plik, dla którego `pg_restore --list` kończy się powodzeniem, suma kontrolna została zapisana, a druga kopia znajduje się w innym miejscu.

## 1. Przygotowanie

1. Otwórz Render Dashboard i wybierz właściwą bazę PostgreSQL.
2. Sprawdź, czy baza jest dostępna i czy plan/termin jej wygaśnięcia nie uległ zmianie.
3. W sekcji połączeń odczytaj parametry **External Database URL** wyłącznie na swoim urządzeniu. Nie wklejaj URL do czatu, issue, PR ani komunikatora.
4. Jeżeli Render wymaga IP allowlist, dodaj wyłącznie aktualny publiczny adres IP urządzenia na czas kopii. Nie otwieraj bazy dla `0.0.0.0/0`. Po zakończeniu usuń tymczasowy wpis.
5. Zainstaluj Termux z zaufanego źródła, otwórz go i wykonaj:

```sh
pkg update
pkg install postgresql
termux-setup-storage
mkdir -p ~/backups/wspolna-nadzieja
chmod 700 ~/backups ~/backups/wspolna-nadzieja
```

## 2. Zapisz dane logowania lokalnie

Utwórz plik hasła PostgreSQL:

```sh
umask 077
nano ~/.pgpass
```

Wpisz jedną linię w formacie:

```text
HOST:PORT:DATABASE:USERNAME:PASSWORD
```

Użyj wartości z External Database URL. W pliku `.pgpass` dwukropek i ukośnik odwrotny wewnątrz pól muszą być poprzedzone ukośnikiem odwrotnym. Zapisz plik i zamknij edytor, a następnie:

```sh
chmod 600 ~/.pgpass
```

Nie umieszczaj zawartości `.pgpass` w repozytorium ani w kopii przeznaczonej do udostępnienia. Nie wysyłaj jej nikomu.

## 3. Wykonaj kopię w formacie custom

Ustaw parametry połączenia w bieżącej sesji Termux, wpisując je lokalnie (nie wklejaj ich do czatu):

```sh
export PGHOST='HOST_Z_RENDER'
export PGPORT='PORT_Z_RENDER'
export PGDATABASE='NAZWA_BAZY'
export PGUSER='UŻYTKOWNIK'
export PGPASSFILE="$HOME/.pgpass"
```

Wykonaj kopię z datą w nazwie:

```sh
BACKUP="$HOME/backups/wspolna-nadzieja/wspolna-nadzieja-$(date +%Y%m%d-%H%M%S).dump"
pg_dump --format=custom --no-owner --no-acl --verbose --file="$BACKUP"
```

Jeżeli polecenie zwróci błąd, nie traktuj pliku jako poprawnej kopii. Zachowaj komunikat błędu bez ujawniania danych logowania.

## 4. Zweryfikuj plik

```sh
test -s "$BACKUP" && echo "Plik istnieje i nie jest pusty"
pg_restore --list "$BACKUP" > "${BACKUP}.toc"
echo "pg_restore exit: $?"
(cd "$(dirname "$BACKUP")" && sha256sum "$(basename "$BACKUP")" > "$(basename "$BACKUP").sha256")
ls -lh "$BACKUP" "${BACKUP}.toc" "${BACKUP}.sha256"
```

Wymagane: plik ma niezerowy rozmiar, `pg_restore --list` kończy się kodem 0 i pokazuje listę obiektów, a suma SHA-256 jest zapisana. Nie wystarczy sam komunikat `pg_dump` bez błędu.

## 5. Zrób drugą kopię

Skopiuj zweryfikowany plik i sumę do pamięci współdzielonej Androida:

```sh
mkdir -p ~/storage/shared/Download/WspolnaNadzieja-backup
cp "$BACKUP" "$BACKUP.sha256" ~/storage/shared/Download/WspolnaNadzieja-backup/
(cd ~/storage/shared/Download/WspolnaNadzieja-backup && sha256sum -c "$(basename "$BACKUP").sha256")
```

Dodatkowo przechowuj drugą kopię w innym, kontrolowanym miejscu (np. zaszyfrowanym nośniku lub prywatnej przestrzeni plików). Nie publikuj dumpa ani nie wysyłaj go w publicznym repozytorium. Dump może zawierać dane osobowe, historię rozmów i inne poufne informacje.

## 6. Test odtworzenia — bez dotykania produkcji

Najlepszym potwierdzeniem odtwarzalności jest przywrócenie kopii do **osobnej, tymczasowej bazy testowej** o zgodnej wersji PostgreSQL:

```sh
createdb -h HOST_TEST -U USER_TEST wspolna_nadzieja_restore_test
pg_restore --exit-on-error --no-owner --no-acl \
  --host=HOST_TEST --username=USER_TEST \
  --dbname=wspolna_nadzieja_restore_test "$BACKUP"
```

Następnie sprawdź obecność oczekiwanych tabel i liczbę rekordów. Nigdy nie testuj odtworzenia przez nadpisanie bazy produkcyjnej. Po teście usuń wyłącznie tymczasową bazę testową zgodnie z własną procedurą.

## 7. Zamknięcie

- Usuń tymczasową regułę IP allowlist, jeśli została dodana.
- Zakończ sesję Termux i usuń zmienne połączenia: `unset PGHOST PGPORT PGDATABASE PGUSER PGPASSFILE`.
- Zachowaj dump, sumę kontrolną i wynik testu odtworzenia w bezpiecznych lokalizacjach.
- Zapisz datę, wersję PostgreSQL, rozmiar pliku, wynik weryfikacji i wynik odtworzenia — nigdy hasło ani pełny URL.

## Kryterium ukończenia

Kopia jest **zweryfikowana** dopiero po spełnieniu wszystkich warunków: dump utworzony, `pg_restore --list` zakończony kodem 0, suma SHA-256 sprawdzona po skopiowaniu, druga kopia istnieje oraz test odtworzenia w izolowanej bazie zakończył się powodzeniem.
