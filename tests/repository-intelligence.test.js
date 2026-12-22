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
    ["deepcommit/server.js", body.join("\\n")]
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
