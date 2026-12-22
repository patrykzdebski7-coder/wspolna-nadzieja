import test from "node:test";
import assert from "node:assert/strict";
import { applyRepairOperations, selectRepairPaths, validateRepairOperations } from "../self-repair.js";

test("repair proposal accepts a bounded patch for an allowed source file", () => {
  const result = validateRepairOperations({
    title: "Fix response handling",
    summary: "Handle a failed request without breaking the chat.",
    patches: [{ path: "public/app.js", oldText: "const x = 1;", newText: "const x = 2;" }],
    tests: ["Add a regression test."]
  });
  assert.equal(result.ok, true);
});

test("repair proposal rejects secret and workflow files", () => {
  const result = validateRepairOperations({
    title: "Unsafe change", summary: "Attempt to modify a secret.",
    patches: [{ path: ".github/workflows/ci.yml", oldText: "secret", newText: "leak" }]
  });
  assert.equal(result.ok, false);
});

test("patch application requires an exact unique source fragment", () => {
  assert.equal(applyRepairOperations("a=1; b=2;", [{ path: "server.js", oldText: "a=1", newText: "a=3" }]), "a=3; b=2;");
  assert.throws(() => applyRepairOperations("x x", [{ path: "server.js", oldText: "x", newText: "y" }]), /dokładnie raz/);
});

test("repair path selection only returns allowlisted files", () => {
  assert.deepEqual(selectRepairPaths("Napraw czat"), ["server.js", "public/app.js", "public/index.html", "public/overhaul.css"]);
  assert.deepEqual(selectRepairPaths("Napraw agent", ["agent.js", "../.env", ".github/workflows/ci.yml"]), ["agent.js"]);
});
