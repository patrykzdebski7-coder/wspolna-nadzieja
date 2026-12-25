import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const script = await readFile(new URL("../public/entrepreneur.js", import.meta.url), "utf8");

test("business workspace exposes a local sales pipeline with measurable stages", () => {
  assert.match(html, /id="salesPipeline"/);
  assert.match(html, /id="salesLeadForm"/);
  assert.match(html, /id="salesLeadName"/);
  assert.match(html, /id="salesLeadOffer"/);
  assert.match(html, /id="salesLeadValue"/);
  assert.match(html, /id="salesLeadStage"/);
  assert.match(html, /id="exportSalesPipeline"/);
  for (const stage of ["lead", "contacted", "offer", "won", "lost"]) {
    assert.match(html, new RegExp('value="' + stage + '"'));
  }
});

test("sales pipeline stores only locally, validates values and separates active pipeline from confirmed wins", () => {
  assert.match(script, /wn_sales_pipeline_v1/);
  assert.match(script, /localStorage\.getItem\(salesPipelineKey/);
  assert.match(script, /localStorage\.setItem\(salesPipelineKey/);
  assert.match(script, /value>10000000/);
  assert.match(script, /\["lead","contacted","offer"\]/);
  assert.match(script, /item\.stage==="won"/);
  assert.match(script, /Potwierdzone wygrane|Potwierdzone/);
  assert.match(script, /function exportSalesPipeline/);
  assert.match(script, /text\/csv;charset=utf-8/);
  assert.ok(script.includes(String.raw`/^\s*[=+@-]/`));
  assert.match(script, /setTimeout\(\(\)=>URL\.revokeObjectURL\(url\),30000\)/);
});

test("service worker invalidates old installed app shell and never caches API responses", async () => {
  const worker = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.match(worker, /wspolna-nadzieja-shell-v20/);
  assert.match(worker, /"\/most-chatgpt\.html"/);
  assert.match(worker, /"\/most-chatgpt\.js"/);
  assert.match(worker, /url\.pathname\.startsWith\("\/api\/"\)/);
  assert.match(worker, /request\.method !== "GET"/);
});
