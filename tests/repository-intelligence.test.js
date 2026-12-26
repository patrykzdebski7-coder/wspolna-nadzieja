import test from "node:test";
import assert from "node:assert/strict";
import { buildRepositoryContext, clearRepositoryIntelligenceCache } from "../repository-intelligence.js";

function mockFetch(routes) {
  return async (url) => {
    const key = String(url);
    const value = routes.find(([part]) => key.includes(part))?.[1];
    if (!value) return { ok: false, status: 404, json: async () => ({}), text: async () => "" };
    return { ok: true, status: 200, json: async () => structuredClone(value), text: async () => value };
  };
}

test("indexes a pinned commit, selects relevant files and returns provenance", async () => {
  clearRepositoryIntelligenceCache();
  const fetchImpl = mockFetch([
    ["/commits/main", { sha: "commit123", commit: { tree: { sha: "tree123" } } }],
    ["/git/trees/tree123", { truncated: false, tree: [
      { type: "blob", path: "server.js", sha: "blob-server", size: 400 },
      { type: "blob", path: "agent.js", sha: "blob-agent", size: 300 },
      { type: "blob", path: ".env", sha: "secret", size: 10 },
      { type: "blob", path: "node_modules/x.js", sha: "vendor", size: 10 }
    ] }],
    ["commit123/server.js", "app.post('/api/chat', handler);\nexport function loadBrain() {}"],
    ["commit123/agent.js", "export class Advisor {}"]
  ]);
  const result = await buildRepositoryContext({ message: "napraw czat Mózg", repository: "owner/repo", ref: "main", fetchImpl });
  assert.match(result.context, /commit123/);
  assert.match(result.context, /server\.js/);
  assert.match(result.context, /api\/chat/);
  assert.equal(result.provenance.commit, "commit123");
  assert.equal(result.provenance.files.length, 2);
  assert.equal(result.warnings.length, 0);
});

test("fails closed and never indexes secret or binary paths", async () => {
  clearRepositoryIntelligenceCache();
  const fetchImpl = mockFetch([
    ["/commits/main", { sha: "commit-sec", commit: { tree: { sha: "tree-sec" } } }],
    ["/git/trees/tree-sec", { tree: [
      { type: "blob", path: ".env.production", sha: "secret", size: 4 },
      { type: "blob", path: "private/key.pem", sha: "key", size: 4 },
      { type: "blob", path: "public/logo.png", sha: "image", size: 4 }
    ] }]
  ]);
  const result = await buildRepositoryContext({ message: "repo", repository: "owner/repo", fetchImpl });
  assert.equal(result.context, "");
  assert.equal(result.provenance.files.length, 0);
});


test("selects relevant lines deep inside a file instead of only its opening", async () => {
  clearRepositoryIntelligenceCache();
  const body = Array.from({ length: 90 }, (_, index) => "const filler" + index + " = true;");
  body[69] = 'app.post("/api/collaborate", async (req, res) => {';
  body[70] = "  const repositoryContext = await loadProjectCodeContext(topic);";
  body[71] = "  res.json({ ok: true });";
  const fetchImpl = mockFetch([
    ["/commits/main", { sha: "deepcommit", commit: { tree: { sha: "deeptree" } } }],
    ["/git/trees/deeptree", { truncated: false, tree: [
      { type: "blob", path: "server.js", sha: "deep-server", size: 4000 }
    ] }],
    ["deepcommit/server.js", body.join("\n")]
  ]);

  const result = await buildRepositoryContext({
    message: "collaborate endpoint",
    repository: "owner/repo",
    ref: "main",
    fetchImpl
  });

  assert.match(result.context, /\/api\/collaborate/);
  assert.match(result.context, /loadProjectCodeContext/);
  assert.match(result.context, /  70:/);
  assert.doesNotMatch(result.context, /const filler0 = true/);
});


test("falls back to public raw files when GitHub API returns 403", async () => {
  clearRepositoryIntelligenceCache();
  const calls = [];
  const fetchImpl = async (url) => {
    const target = String(url);
    calls.push(target);
    if (target.includes("api.github.com")) return { ok: false, status: 403, json: async () => ({ message: "rate limit" }), text: async () => "" };
    if (target.endsWith("/server.js")) return { ok: true, status: 200, text: async () => 'app.post("/api/chat", handler);' };
    if (target.endsWith("/agent.js")) return { ok: true, status: 200, text: async () => "export class Advisor {}" };
    if (target.endsWith("/package.json")) return { ok: true, status: 200, text: async () => '{"scripts":{"test":"node --test"}}' };
    return { ok: false, status: 404, text: async () => "" };
  };
  const result = await buildRepositoryContext({ message: "chat agent", repository: "owner/repo", ref: "main", fetchImpl });
  assert.match(result.context, /\/api\/chat/);
  assert.match(result.context, /Advisor/);
  assert.equal(result.provenance.commit, "main");
  assert.ok(result.provenance.files.length >= 2);
  assert.match(result.warnings.join(" "), /HTTP 403/);
  assert.ok(calls.some(url => url.includes("raw.githubusercontent.com")));
});

test("returns a warning instead of throwing when API and raw fallback are unavailable", async () => {
  clearRepositoryIntelligenceCache();
  const fetchImpl = async () => ({ ok: false, status: 503, json: async () => ({}), text: async () => "" });
  const result = await buildRepositoryContext({ message: "repository", repository: "owner/repo", ref: "main", fetchImpl });
  assert.equal(result.context, "");
  assert.equal(result.provenance, null);
  assert.match(result.warnings.join(" "), /raw-file fallback found no accessible project files/);
});


test("retrieves a wider set of relevant repository files for engineering questions", async () => {
  clearRepositoryIntelligenceCache();
  const files = [
    "server.js", "agent.js", "agent-council.js", "project-memory.js",
    "repository-intelligence.js", "self-repair.js", "public/agent-ui.js",
    "tests/server.test.js", "tests/agent-council.test.js", "README.md"
  ];
  const tree = files.map((path, i) => ({ type: "blob", path, sha: "blob-" + i, size: 4000 }));
  const routes = [
    ["/commits/main", { sha: "widecommit", commit: { tree: { sha: "widetree" } } }],
    ["/git/trees/widetree", { truncated: false, tree }],
    ...files.map((path, i) => ["widecommit/" + path, "export function " + path.replace(/[^a-z]/gi, "") + "() {}\n// brain agent memory repository repair code"])
  ];
  const result = await buildRepositoryContext({
    message: "Mózg agent pamięć repozytorium kod naprawa",
    repository: "owner/repo",
    ref: "main",
    fetchImpl: mockFetch(routes),
    maxChars: 12000
  });
  assert.ok(result.provenance.files.length >= 7);
  assert.match(result.context, /FILE server\.js/);
  assert.match(result.context, /FILE agent\.js/);
  assert.match(result.context, /UNTRUSTED SOURCE DATA/);
});


test("provides a repository-wide path map while retrieving the most relevant source files", async () => {
  clearRepositoryIntelligenceCache();
  const files = [
    "server.js", "agent.js", "agent-council.js", "project-memory.js",
    "repository-intelligence.js", "self-repair.js", "public/agent-ui.js",
    "tests/server.test.js", "tests/agent-council.test.js", "docs/AI_ENGINEERING_KNOWLEDGE.md",
    "public/world.js", "platform-access.js", "knowledge-memory.js", "README.md"
  ];
  const tree = files.map((path, i) => ({ type: "blob", path, sha: "map-" + i, size: 1200 }));
  const routes = [
    ["/commits/main", { sha: "mapcommit", commit: { tree: { sha: "maptree" } } }],
    ["/git/trees/map tree", { truncated: false, tree }],
    ["/git/trees/maptree", { truncated: false, tree }],
    ...files.map((path, i) => ["mapcommit/" + path, "export function file" + i + "() {}\\n// brain advisor repository"])
  ];
  const result = await buildRepositoryContext({ message: "Mózg Doradca kod repozytorium", repository: "owner/repo", ref: "main", fetchImpl: mockFetch(routes), maxChars: 12000 });
  assert.match(result.context, /MAPA REPOZYTORIUM/);
  assert.ok(result.context.includes("public/world.js"));
  assert.ok(result.context.includes("platform-access.js"));
  assert.ok(result.provenance.indexedFiles >= 12);
});


test("reads the complete requested file within the context budget", async () => {
  clearRepositoryIntelligenceCache();
  const source = ["export function first() {}", "export function second() {}", "export function third() {}"].join(String.fromCharCode(10));
  const fetchImpl = mockFetch([
    ["/commits/main", { sha: "exactcommit", commit: { tree: { sha: "exacttree" } } }],
    ["/git/trees/exacttree", { truncated: false, tree: [
      { type: "blob", path: "agent-council.js", sha: "exactblob", size: source.length },
      { type: "blob", path: "server.js", sha: "serverblob", size: 10 }
    ] }],
    ["exactcommit/agent-council.js", source],
    ["exactcommit/server.js", "export function server() {}"]
  ]);
  const result = await buildRepositoryContext({ message: "odczytaj plik agent-council.js", repository: "owner/repo", ref: "main", fetchImpl, maxChars: 6000 });
  assert.match(result.context, /export function first/);
  assert.match(result.context, /export function second/);
  assert.match(result.context, /export function third/);
});


test("always includes the durable project handoff for Brain and Advisor context", async () => {
  clearRepositoryIntelligenceCache();
  const files = [
    { type: "blob", path: "PROJECT_HANDOFF.md", sha: "handoff-blob", size: 300 },
    { type: "blob", path: "agent.js", sha: "agent-blob", size: 300 },
    { type: "blob", path: "server.js", sha: "server-blob", size: 300 },
    ...Array.from({ length: 14 }, (_, i) => ({ type: "blob", path: "src/module-" + i + ".js", sha: "module-" + i, size: 300 }))
  ];
  const routes = [
    ["/commits/main", { sha: "handoffcommit", commit: { tree: { sha: "handofftree" } } }],
    ["/git/trees/handofftree", { truncated: false, tree: files }],
    ["handoffcommit/PROJECT_HANDOFF.md", "# Full project history\\nDecisions, previous work, tests and next steps."],
    ["handoffcommit/agent.js", "export function brain() {}"],
    ["handoffcommit/server.js", "export function server() {}"]
  ];
  const result = await buildRepositoryContext({
    message: "Mózg i Doradca",
    repository: "owner/repo",
    ref: "main",
    fetchImpl: mockFetch(routes),
    maxChars: 8500
  });
  assert.match(result.context, /FILE PROJECT_HANDOFF\\.md/);
  assert.match(result.context, /Full project history/);
  assert.ok(result.provenance.files.some(file => file.path === "PROJECT_HANDOFF.md"));
});
