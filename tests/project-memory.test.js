import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadProjectMemory } from "../project-memory.js";

test("ranks project memory against the current user message and returns bounded notes", async () => {
  let captured;
  const pool = {
    query: async (sql, params) => {
      if (sql.includes("FROM agent_memory")) captured = { sql, params };
      return {
        rows: [
          { category: "learning", content: "PostgreSQL pamięć semantyczna", source_task_id: "council-123", verification_status: "verified", created_at: new Date("2026-12-20T10:00:00Z"), relevance: 0.8 },
          { category: "self_review", content: "Ogólne wnioski o testach", verification_status: "verified", created_at: new Date("2026-12-21T10:00:00Z"), relevance: 0.1 }
        ]
      };
    }
  };
  const notes = await loadProjectMemory(pool, true, "Jak działa PostgreSQL pamięć semantyczna?");
  assert.deepEqual(captured.params, ["Jak działa PostgreSQL pamięć semantyczna?", 20]);
  assert.match(captured.sql, /ts_rank_cd\(to_tsvector\('simple', content\), plainto_tsquery\('simple', \$1\)\)/);
  assert.match(captured.sql, /to_tsvector\('simple', content\) @@ plainto_tsquery\('simple', \$1\)/);
  assert.match(captured.sql, /ORDER BY relevance DESC, created_at DESC/);
  assert.match(captured.sql, /LIMIT \$2/);
  assert.equal(notes.length, 2);
  assert.match(notes[0], /PostgreSQL pamięć semantyczna/);
  assert.match(notes[0], /źródło: council-123/);
  assert.match(captured.sql, /source_task_id/);
  assert.match(notes[1], /Ogólne wnioski o testach/);
});

test("caps the search phrase and total memory context", async () => {
  let params;
  const pool = {
    query: async (_sql, values) => {
      if (_sql.includes("FROM agent_memory")) params = values;
      return { rows: [{ category: "learning", content: "W".repeat(9000), verification_status: "verified", created_at: null }] };
    }
  };
  const notes = await loadProjectMemory(pool, true, "x".repeat(9000));
  assert.equal(params[0].length, 500);
  assert.ok(notes.join("").length <= 12000);
  assert.ok(notes.join("").length > 9000);
});

test("does not query when database is unavailable and tolerates a missing memory table", async () => {
  let called = false;
  const pool = { query: async () => { called = true; throw new Error('relation "agent_memory" does not exist'); } };
  assert.deepEqual(await loadProjectMemory(pool, false, "test"), []);
  assert.equal(called, false);
  assert.deepEqual(await loadProjectMemory(pool, true, "test"), []);
  assert.equal(called, true);
});

test("chat endpoint supplies the current message to project memory retrieval", () => {
  const server = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  assert.match(server, /loadProjectMemory\(pool, dbReady, message\)/);
});

test("Agent Council uses the same topic-aware memory retrieval", () => {
  const agent = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  assert.match(agent, /loadProjectMemoryRows\(/);
  assert.match(agent, /validation\.value\.topic \+ " " \+ validation\.value\.context/);
  assert.match(agent, /memory: councilMemory/);
});

test("agent schema creates the matching GIN index for full-text memory search", () => {
  const agent = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  assert.match(agent, /CREATE INDEX IF NOT EXISTS agent_memory_content_search_idx\s+ON agent_memory USING GIN \(to_tsvector\('simple', content\)\)/);
});

test("falls back to recent project memory when the topic has no full-text match", async () => {
  const calls = [];
  const pool = {
    query: async (sql, params) => {
      calls.push({ sql, params });
      if (!sql.includes("FROM agent_memory")) return { rows: [] };
      const memoryCallCount = calls.filter(call => call.sql.includes("FROM agent_memory")).length;
      if (memoryCallCount === 1) return { rows: [] };
      return { rows: [{ category: "learning", content: "Ostatni zapis", verification_status: "verified", created_at: null }] };
    }
  };
  const notes = await loadProjectMemory(pool, true, "temat bez dopasowania");
  const memoryCalls = calls.filter(call => call.sql.includes("FROM agent_memory"));
  assert.equal(memoryCalls.length, 2);
  assert.match(memoryCalls[0].sql, /to_tsvector\('simple', content\) @@ plainto_tsquery\('simple', \$1\)/);
  assert.match(memoryCalls[1].sql, /ORDER BY created_at DESC/);
  assert.match(memoryCalls[1].sql, /LIMIT \$1/);
  assert.deepEqual(memoryCalls[1].params, [20]);
  assert.match(notes[0], /Ostatni zapis/);
});


test("reciprocal agent learning is persisted as attributed project memory", () => {
  const agent = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  assert.match(agent, /for \(const item of result\.learningExchange \|\| \[\]\)/);
  assert.match(agent, /INSERT INTO agent_memory\(source_task_id,category,content\) VALUES\(\$1,'council',\$2\)/);
  assert.match(agent, /INSERT INTO agent_memory\(source_task_id,category,content\) VALUES\(\$1,'autonomous_analysis',\$2\)/);
  assert.match(agent, /source: "reciprocal_council_learning"/);
  assert.match(agent, /source: "autonomous_reciprocal_council_learning"/);
  assert.match(agent, /verification: "reflection_only_pending_source_or_test"/);
  assert.match(agent, /agent: item\.agent/);
});


test("autonomous research rotates across broad topics instead of alternating between two", () => {
  const agent = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  assert.match(agent, /\[topics\.length\]/);
  assert.match(agent, /const recentTopics = new Set/);
  assert.match(agent, /topics\.find\(item => !recentTopics\.has\(item\)\)/);
  for (const domain of ["OWASP", "PWA", "Android", "RAG", "Tokeny, TPM"]) {
    assert.ok(agent.includes(domain), "missing autonomous research domain: " + domain);
  }
});


test("owner-verified and pending-review lessons enter context with explicit trust labels", async () => {
  const calls = [];
  const pool = {
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [] };
    }
  };
  await loadProjectMemory(pool, true, "nowy temat");
  const memoryCalls = calls.filter(call => call.sql.includes("FROM agent_memory"));
  assert.equal(memoryCalls.length, 2);
  for (const call of memoryCalls) {
    assert.match(call.sql, /verification_status IN \('verified','pending_review'\)/);
  }
  assert.match(memoryCalls[0].sql, /to_tsvector/);
  assert.match(memoryCalls[0].sql, /source_task_id/);
  assert.match(memoryCalls[1].sql, /source_task_id/);
  assert.match(memoryCalls[1].sql, /ORDER BY created_at DESC/);
});


test("unverified, rejected and legacy NULL lessons stay out of model context while pending-review is admitted as a hypothesis", async () => {
  const calls = [];
  const pool = {
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [] };
    }
  };
  await loadProjectMemory(pool, true, "temat");
  const memoryCalls = calls.filter(call => call.sql.includes("FROM agent_memory"));
  assert.equal(memoryCalls.length, 2);
  for (const call of memoryCalls) {
    assert.match(call.sql, /verification_status IN \('verified','pending_review'\)/);
  }
});

test("deduplicates verified and pending-review memory before applying ranked and recent limits", async () => {
  const calls = [];
  const pool = {
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [] };
    }
  };
  await loadProjectMemory(pool, true, "temat");
  const memoryCalls = calls.filter(call => call.sql.includes("FROM agent_memory"));
  assert.equal(memoryCalls.length, 2);
  assert.match(memoryCalls[0].sql, /WITH deduplicated AS/);
  assert.match(memoryCalls[0].sql, /SELECT DISTINCT ON \(category, content\)/);
  assert.match(memoryCalls[0].sql, /ORDER BY category, content, \(verification_status = 'verified'\) DESC, created_at DESC, id DESC/);
  assert.match(memoryCalls[0].sql, /ORDER BY relevance DESC, created_at DESC/);
  assert.match(memoryCalls[1].sql, /SELECT DISTINCT ON \(category, content\)/);
  assert.match(memoryCalls[1].sql, /ORDER BY created_at DESC/);
  for (const call of memoryCalls) assert.match(call.sql, /verification_status IN \('verified','pending_review'\)/);
});


test("pending-review lessons are explicitly labelled as hypotheses, never facts", async () => {
  const pool = { query: async () => ({ rows: [{ category: "learning", content: "Wniosek po debacie", verification_status: "pending_review", created_at: null }] }) };
  const notes = await loadProjectMemory(pool, true, "temat");
  assert.equal(notes.length, 1);
  assert.match(notes[0], /HIPOTEZA DO WERYFIKACJI/);
  assert.match(notes[0], /weryfikacja: pending_review/);
});

 
test("self-review reflections enter reusable memory as pending-review hypotheses", () => {
  const agent = readFileSync(new URL("../agent.js", import.meta.url), "utf8");
  assert.ok(agent.includes("INSERT INTO agent_memory(source_task_id,category,content,verification_status) VALUES($1,'self_review',$2,'pending_review')"));
});
