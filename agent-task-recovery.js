export async function recoverStaleAgentTasks({ pool, audit, staleAfterMinutes = 15 }) {
  if (!pool || typeof pool.query !== "function") return [];
  const minutes = Number(staleAfterMinutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    throw new RangeError("Limit odzyskiwania zadań musi wynosić od 1 do 1440 minut.");
  }
  const result = await pool.query(
    `UPDATE agent_tasks
     SET status='failed',
         lease_token=NULL,
         error='Zadanie przerwane: worker nie odnowił dzierżawy przez co najmniej ' || $1::text || ' minut.',
         updated_at=NOW()
     WHERE status='running'
       AND updated_at < NOW() - ($1 * INTERVAL '1 minute')
     RETURNING id,title`,
    [minutes]
  );
  for (const task of result.rows || []) {
    if (typeof audit === "function") {
      // Recovery has already committed in the database; audit is best-effort
      // and must never prevent the worker from processing remaining tasks.
      try {
        await audit("task_recovered_after_worker_loss", task.id, {
          title: task.title,
          staleAfterMinutes: minutes,
          action: "marked_failed_no_automatic_retry"
        });
      } catch {
        // Keep recovery successful even when the audit sink is unavailable.
      }
    }
  }
  return result.rows || [];
}
