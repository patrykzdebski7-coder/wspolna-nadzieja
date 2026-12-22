# Bezpieczny endpoint autonomicznej nauki

Endpoint `POST /api/agent/scheduled-learning` jest osobnym wejściem dla przyszłego harmonogramu zewnętrznego.

## Ochrona i zachowanie

- Wymaga osobnego sekretu `AGENT_SCHEDULE_TOKEN` w nagłówku `Authorization: Bearer ...`; brak sekretu zwraca 503, błędny token 401.
- Porównanie tokenu używa porównania stałoczasowego. Wartość tokenu nie trafia do logów ani odpowiedzi.
- Limit wejściowy: jedno żądanie na minutę na proces.
- Wykonuje wyłącznie istniejącą analizę Mózgu/Rady, jeśli właściciel wcześniej włączył `autonomous_analysis_enabled`.
- Wspólny advisory lock PostgreSQL i kontrola 24 godzin chronią przed równoległymi lub zbyt częstymi sesjami.
- Nie przetwarza kolejki zadań, nie zatwierdza zadań, nie zmienia kodu, nie publikuje, nie scala i nie wdraża.

## Aktywacja

Sam endpoint nie uruchamia harmonogramu. Do automatycznego wywoływania potrzebny jest osobny workflow GitHub Actions i zgodne sekrety w GitHub oraz Render. Nie konfigurować tych sekretów ani nie scalać workflow uruchamiającego codzienne zadania bez osobnej zgody właściciela. Ustawienie autonomicznej analizy w panelu Agenta nadal musi być włączone przez właściciela.

## Wyniki

- `completed` — analiza zakończona i zapisana.
- `cooldown` — limit 24 godzin jeszcze obowiązuje.
- `disabled` — właściciel nie włączył autonomicznej analizy.
- `busy` — inna instancja wykonuje sesję; odpowiedź zawiera `Retry-After`.
