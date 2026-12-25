import crypto from "node:crypto";

export const AGENT_MESSAGE_ROLES = Object.freeze(["brain", "advisor", "engineer", "skeptic", "developer"]);

const MAX_MESSAGE_CHARS = 5000;
const MAX_TOPIC_CHARS = 300;
const MAX_REPLY_CHARS = 6000;

export async function runAgentMessageBatch({
  pool,
  generateReply,
  batchSize = 2,
  maxAttempts = 3,
  leaseSeconds = 120
}) {
  if (!pool || typeof pool.query !== "function" || typeof generateReply !== "function") {
    throw new TypeError("Worker wymaga puli PostgreSQL i funkcji generowania odpowiedzi.");
  }
  const limit = Math.max(1, Math.min(5, Number(batchSize) || 2));
  const attempts = Math.max(1, Math.min(5, Number(maxAttempts) || 3));
  const lease = Math.max(30, Math.min(600, Number(leaseSeconds) || 120));
  const claimToken = crypto.randomUUID();

  // Zadania, które wyczerpały retry i nie mają już aktywnego lease,
  // otrzymują jawny stan końcowy zamiast pozostawać w kolejce bez końca.
  await pool.query(
    `UPDATE agent_messages
     SET status = 'failed', claim_token = NULL, lease_until = NULL,
         last_error = 'retry_limit_exceeded'
     WHERE recipient = ANY($1::text[]) AND attempt_count >= $2
       AND (status = 'queued' OR (status = 'processing' AND lease_until < NOW()))`,
    [AGENT_MESSAGE_ROLES, attempts]
  );

  // Jedno polecenie SQL atomowo przejmuje wiadomości. SKIP LOCKED pozwala
  // wielu instancjom Render pracować bez pobrania tego samego zadania.
  const claimed = await pool.query(
    `WITH candidates AS (
       SELECT id FROM agent_messages
       WHERE (status = 'queued' AND recipient = ANY($1::text[]))
          OR (status = 'processing' AND lease_until < NOW() AND recipient = ANY($1::text[]))
       ORDER BY created_at ASC, id ASC
       FOR UPDATE SKIP LOCKED
       LIMIT $2
     )
     UPDATE agent_messages AS message
     SET status = 'processing',
         attempt_count = message.attempt_count + 1,
         claim_token = $3,
         lease_until = NOW() + ($4::int * INTERVAL '1 second'),
         last_error = NULL
     FROM candidates
     WHERE message.id = candidates.id
       AND message.attempt_count < $5
     RETURNING message.id, message.recipient, message.topic, message.content,
               message.correlation_id, message.attempt_count`,
    [AGENT_MESSAGE_ROLES, limit, claimToken, lease, attempts]
  );

  const results = [];
  for (const row of claimed.rows || []) {
    const role = String(row.recipient || "").toLowerCase();
    if (!AGENT_MESSAGE_ROLES.includes(role)) {
      results.push({ id: row.id, status: "ignored_invalid_role" });
      continue;
    }
    const topic = String(row.topic || "").slice(0, MAX_TOPIC_CHARS);
    const message = String(row.content || "").slice(0, MAX_MESSAGE_CHARS);
    try {
      const answer = String(await generateReply({
        id: row.id,
        role,
        topic,
        content: message,
        correlationId: row.correlation_id || null,
        attempt: Number(row.attempt_count) || 1
      }) || "").trim().slice(0, MAX_REPLY_CHARS);
      if (!answer) throw new Error("empty_agent_reply");

      // Najpierw warunkowo zamykamy zadanie z aktualnym claim tokenem.
      // Dopiero RETURNING z UPDATE może utworzyć odpowiedź: spóźniony worker
      // po utracie lease nie zapisze osieroconej ani podwójnej odpowiedzi.
      // Całość jest jednym statement, więc błąd INSERT cofa również UPDATE.
      const saved = await pool.query(
        `WITH completed AS (
           UPDATE agent_messages
           SET status = 'completed', processed_at = NOW(),
               claim_token = NULL, lease_until = NULL, last_error = NULL
           WHERE id = $6 AND status = 'processing' AND claim_token = $7
           RETURNING id, recipient, topic, correlation_id
         ),
         reply AS (
           INSERT INTO agent_messages
             (id, sender, recipient, message_type, topic, content, correlation_id,
              reply_to, status, processed_at)
           SELECT $1, completed.recipient, 'system', 'analysis_result',
                  completed.topic, $4, completed.correlation_id,
                  completed.id, 'completed', NOW()
           FROM completed
           RETURNING id
         )
         SELECT id FROM reply`,
        [crypto.randomUUID(), role, topic, answer, row.correlation_id || null, row.id, claimToken]
      );
      results.push({ id: row.id, status: saved.rowCount ? "completed" : "lease_lost" });
    } catch (error) {
      const safeError = String(error?.message || "agent_worker_error")
        .replace(/[\r\n\t]/g, " ").slice(0, 180);
      await pool.query(
        `UPDATE agent_messages
         SET status = CASE WHEN attempt_count >= $3 THEN 'failed' ELSE 'queued' END,
             claim_token = NULL, lease_until = NULL, last_error = $4
         WHERE id = $1 AND status = 'processing' AND claim_token = $2`,
        [row.id, claimToken, attempts, safeError]
      );
      results.push({ id: row.id, status: Number(row.attempt_count) >= attempts ? "failed" : "retry_queued" });
    }
  }
  return { claimed: (claimed.rows || []).length, results };
}
