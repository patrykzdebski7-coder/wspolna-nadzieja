export async function loadProjectMemory(pool, dbReady, query = "") {
  if (!pool || !dbReady) return [];
  try {
    const searchText = String(query || "").trim().slice(0, 500);
    const result = await pool.query(
      `SELECT category, content, created_at,
              ts_rank_cd(to_tsvector('simple', content), plainto_tsquery('simple', $1)) AS relevance
       FROM agent_memory
       WHERE category IN ('learning', 'self_review', 'council', 'autonomous_analysis', 'autonomous_innovation', 'autonomous_business')
       ORDER BY relevance DESC, created_at DESC
       LIMIT 20`,
      [searchText]
    );
    let remaining = 7000;
    const notes = [];
    const seen = new Set();
    for (const row of result.rows) {
      const createdAt = row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at || "");
      const content = String(row.content || "").trim();
      const identity = String(row.category || "memory") + "\\0" + content;
      if (!content || seen.has(identity)) continue;
      seen.add(identity);
      const note = "[" + String(row.category || "memory") + (createdAt ? " · " + createdAt : "") + "] " + content;
      const clippedNote = note.slice(0, remaining);
      if (!clippedNote.trim()) continue;
      notes.push(clippedNote);
      remaining -= clippedNote.length;
      if (remaining <= 0) break;
      if (notes.length >= 12) break;
    }
    return notes;
  } catch (error) {
    // Pamięć Agenta może jeszcze nie być zainicjalizowana; rozmowa musi działać dalej.
    if (!/agent_memory.*does not exist/i.test(error.message || "")) {
      console.warn("Project memory read error:", error.message);
    }
    return [];
  }
}
