export async function withPgAdvisoryLock(pool, lockKey, work) {
  if (!pool || typeof pool.connect !== "function") {
    throw new TypeError("Brak puli połączeń PostgreSQL.");
  }
  if (typeof work !== "function") throw new TypeError("Brak funkcji zadania.");
  const key = Number(lockKey);
  if (!Number.isSafeInteger(key)) throw new TypeError("Nieprawidłowy klucz blokady PostgreSQL.");

  const client = await pool.connect();
  let locked = false;
  try {
    const result = await client.query("SELECT pg_try_advisory_lock($1) AS locked", [key]);
    locked = result.rows[0]?.locked === true;
    if (!locked) return { acquired: false, value: undefined };
    return { acquired: true, value: await work(client) };
  } finally {
    if (locked) {
      try { await client.query("SELECT pg_advisory_unlock($1)", [key]); }
      catch { /* Zawsze zwolnij połączenie; PostgreSQL zwolni blokadę po zamknięciu sesji. */ }
    }
    client.release();
  }
}
