export async function loadProjectMemory(pool, dbReady) {
  if (!pool || !dbReady) return [];
  try {
    const result = await pool.query(
      `SELECT category, content FROM agent_memory
       WHERE category IN ('learning', 'self_review')
       ORDER BY created_at DESC
       LIMIT 5`
    );
    let remaining = 2400;
    const notes = [];
    for (const row of result.rows) {
      const note = "[" + String(row.category || "memory") + "] " + String(row.content || "").trim();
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
