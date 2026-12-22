export async function loadProjectMemory(pool, dbReady) {
  if (!pool || !dbReady) return [];
  try {
    const result = await pool.query(
      `SELECT category, content, created_at FROM agent_memory
       WHERE category IN ('learning', 'self_review', 'council', 'autonomous_analysis', 'autonomous_innovation', 'autonomous_business')
       ORDER BY created_at DESC
       LIMIT 12`
    );
    let remaining = 7000;
    const notes = [];
    for (const row of result.rows) {
      const createdAt = row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at || "");
      const note = "[" + String(row.category || "memory") + (createdAt ? " · " + createdAt : "") + "] "
        + String(row.content || "").trim();
      const clippedNote = note.slice(0, remaining);
      if (!clippedNote.trim()) continue;
      notes.push(clippedNote);
      remaining -= clippedNote.length;
      if (remaining <= 0) break;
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
