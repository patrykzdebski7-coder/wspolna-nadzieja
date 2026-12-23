const MEMORY_CATEGORIES = "'learning', 'self_review', 'council', 'autonomous_analysis', 'autonomous_innovation', 'autonomous_business', 'research'";

export async function loadProjectMemoryRows(pool, query = "", limit = 12) {
  if (!pool || typeof pool.query !== "function") return [];
  const searchText = String(query || "").trim().slice(0, 500);
  const boundedLimit = Math.max(1, Math.min(20, Number.isInteger(Number(limit)) ? Number(limit) : 12));
  try {
    if (searchText) {
      const ranked = await pool.query(
        `WITH deduplicated AS (
           SELECT DISTINCT ON (category, content)
                  category, content, source_task_id, created_at, verification_status,
                  ts_rank_cd(to_tsvector('simple', content), plainto_tsquery('simple', $1)) AS relevance
           FROM agent_memory
           WHERE category IN (${MEMORY_CATEGORIES})
             AND verification_status IN ('verified','pending_review')
             AND to_tsvector('simple', content) @@ plainto_tsquery('simple', $1)
           ORDER BY category, content, (verification_status = 'verified') DESC, created_at DESC, id DESC
         )
         SELECT category, content, source_task_id, created_at, verification_status, relevance
         FROM deduplicated
         ORDER BY relevance DESC, created_at DESC
         LIMIT $2`,
        [searchText, boundedLimit]
      );
      if (ranked.rows?.length) return ranked.rows;
    }

    // Empty or unmatched query: return recent unique notes instead of duplicate-heavy results.
    const recent = await pool.query(
      `WITH deduplicated AS (
         SELECT DISTINCT ON (category, content)
                category, content, source_task_id, created_at, verification_status
         FROM agent_memory
         WHERE category IN (${MEMORY_CATEGORIES})
           AND verification_status IN ('verified','pending_review')
         ORDER BY category, content, (verification_status = 'verified') DESC, created_at DESC, id DESC
       )
       SELECT category, content, source_task_id, created_at, verification_status
       FROM deduplicated
       ORDER BY created_at DESC
       LIMIT $1`,
      [boundedLimit]
    );
    return recent.rows || [];
  } catch (error) {
    // Pamięć Agenta może jeszcze nie być zainicjalizowana; rozmowa musi działać dalej.
    if (!/agent_memory.*does not exist/i.test(error.message || "")) {
      console.warn("Project memory read error:", error.message);
    }
    return [];
  }
}

export async function loadProjectMemory(pool, dbReady, query = "") {
  if (!pool || !dbReady) return [];
  const rows = await loadProjectMemoryRows(pool, query, 20);
  let remaining = 12000;
  const notes = [];
  const seen = new Set();
  for (const row of rows) {
    const createdAt = row.created_at instanceof Date
      ? row.created_at.toISOString()
      : String(row.created_at || "");
    const content = String(row.content || "").trim();
    const identity = String(row.category || "memory") + "\\0" + content;
    if (!content || seen.has(identity)) continue;
    seen.add(identity);
    const verification = String(row.verification_status || "unverified");
    const sourceTaskId = String(row.source_task_id || "").trim();
    const provenance = sourceTaskId ? " · źródło: " + sourceTaskId : "";
    const trustNote = verification === "pending_review" ? " · HIPOTEZA DO WERYFIKACJI — nie traktuj jako faktu" : "";
    const note = "[" + String(row.category || "memory") + " · weryfikacja: " + verification + trustNote + provenance + (createdAt ? " · " + createdAt : "") + "] " + content;
    const clippedNote = note.slice(0, remaining);
    if (!clippedNote.trim()) continue;
    notes.push(clippedNote);
    remaining -= clippedNote.length;
    if (remaining <= 0 || notes.length >= 12) break;
  }
  return notes;
}
