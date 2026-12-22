import test from "node:test";
import assert from "node:assert/strict";
import { resolveRepositoryRef } from "../repository-ref.js";

test("repository tools default to the active working branch", () => {
  assert.equal(resolveRepositoryRef(), "fix/core-app-rebuild");
  assert.equal(resolveRepositoryRef({ repositoryRef: "" }), "fix/core-app-rebuild");
});

test("explicit non-production branches can be selected", () => {
  assert.equal(resolveRepositoryRef({ repositoryRef: "feature/agent-audit" }), "feature/agent-audit");
  assert.equal(resolveRepositoryRef({ repositoryRef: "feature/read", repairBaseRef: "feature/repair" }), "feature/repair");
});

test("production branches are never selected as the agent repair base", () => {
  for (const ref of ["main", "master", "production", "prod", "MAIN"]) {
    assert.equal(resolveRepositoryRef({ repositoryRef: ref }), "fix/core-app-rebuild");
  }
  assert.equal(resolveRepositoryRef({ repairBaseRef: "main" }), "fix/core-app-rebuild");
});

test("malformed or traversal-like refs fall back safely", () => {
  for (const ref of ["../main", "feature/../main", "branch name", "x?y", ""]) {
    assert.equal(resolveRepositoryRef({ repositoryRef: ref }), "fix/core-app-rebuild");
  }
});
