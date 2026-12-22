import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/android-apk.yml", import.meta.url), "utf8");

test("Android release publishing requires an explicit manual workflow dispatch", () => {
  assert.match(workflow, /release:\s*\n\s+if: github\.event_name == 'workflow_dispatch' && github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /name: Opublikuj instalator w GitHub Releases/);
});
