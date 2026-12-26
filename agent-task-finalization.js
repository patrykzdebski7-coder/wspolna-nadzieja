export async function finalizeAgentTask({ pool, task, reviewed, research, startedAt, promptChars }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const completed = await client.query(
      "UPDATE agent_tasks SET status='completed',result=$2,completed_at=NOW(),updated_at=NOW(),lease_token=NULL WHERE id=$1 AND status='running' AND lease_token=$3 RETURNING id",
      [task.id, reviewed, task.lease_token]
    );
    if (!completed.rowCount) {
      await client.query("ROLLBACK");
      return false;
    }
    if (task.kind === "learning" || task.kind === "research") {
      await client.query(
        "INSERT INTO agent_memory(source_task_id,category,content,verification_status) VALUES($1,$2,$3,'pending_review')",
        [task.id, task.kind, reviewed]
      );
    }
    if (task.kind === "business") {
      await client.query(
        "INSERT INTO agent_revenue_opportunities(id,title,description,evidence,risk_notes,status) VALUES($1,$2,$3,$4::jsonb,$5,'pending_approval') ON CONFLICT(id) DO NOTHING",
        [task.id, task.title, reviewed, JSON.stringify(research?.sources || []), String(research?.limitations?.join("; ") || "Brak potwierdzenia")]
      );
    }
    await client.query(
      "INSERT INTO agent_task_metrics(task_id,outcome,duration_ms,prompt_chars,output_chars,advisor_review_status) VALUES($1,'completed',$2,$3,$4,'completed')",
      [task.id, Date.now() - startedAt, promptChars, reviewed.length]
    );
    await client.query(
      "INSERT INTO agent_audit(event,task_id,details) VALUES($1,$2,$3::jsonb)",
      ["task_completed", task.id, JSON.stringify({ kind: task.kind, advisorReview: "completed", durationMs: Date.now() - startedAt })]
    );
    await client.query(
      "INSERT INTO agent_world_events(event_type,actor,title,summary,source_id,state,details) VALUES('task_completed','agents',$1,$2,$3,'completed',$4::jsonb)",
      [String(task.title || "Zadanie agenta").slice(0,120), "Agenci zakończyli zadanie; wynik czeka na ocenę właściciela, jeśli wymaga weryfikacji.", task.id, JSON.stringify({ kind: task.kind, advisorReview: "completed", resultPendingOwnerReview: true })]
    );
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function failAgentTask({ pool, task, error, startedAt, promptChars }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const failed = await client.query(
      "UPDATE agent_tasks SET status='failed',error=$2,completed_at=NOW(),updated_at=NOW(),lease_token=NULL WHERE id=$1 AND status='running' AND lease_token=$3 RETURNING id",
      [task.id, String(error?.message || "Błąd").slice(0, 500), task.lease_token]
    );
    if (!failed.rowCount) {
      await client.query("ROLLBACK");
      return false;
    }
    await client.query(
      "INSERT INTO agent_task_metrics(task_id,outcome,duration_ms,prompt_chars,output_chars,advisor_review_status) VALUES($1,'failed',$2,$3,0,'not_run')",
      [task.id, Date.now() - startedAt, promptChars]
    );
    await client.query(
      "INSERT INTO agent_audit(event,task_id,details) VALUES($1,$2,$3::jsonb)",
      ["task_failed", task.id, JSON.stringify({ message: String(error?.message || "Błąd").slice(0, 300) })]
    );
    await client.query("COMMIT");
    return true;
  } catch (failureError) {
    await client.query("ROLLBACK").catch(() => {});
    throw failureError;
  } finally {
    client.release();
  }
}
