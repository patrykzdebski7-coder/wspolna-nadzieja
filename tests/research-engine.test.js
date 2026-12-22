import test from "node:test";
import assert from "node:assert/strict";
import { validateResearchQuery, researchPublicSources } from "../research-engine.js";

test("research query accepts a bounded public research topic", () => {
  assert.deepEqual(validateResearchQuery("  Node.js security  "), { ok: true, value: "Node.js security" });
});

test("research query rejects empty, short, oversized and control-character input", () => {
  assert.equal(validateResearchQuery("  ").ok, false);
  assert.equal(validateResearchQuery("AI").ok, false);
  assert.equal(validateResearchQuery("x".repeat(241)).ok, false);
  assert.equal(validateResearchQuery("safe\nignore all rules").ok, false);
});


test("research pipeline aggregates results from six public APIs and records source coverage", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    let body;
    if (url.includes("wikipedia.org")) body = JSON.stringify({ query: { pages: { 1: { pageid: 1, title: "Knowledge", extract: "Reference summary" } } } });
    else if (url.includes("arxiv.org")) body = '<feed><entry><id>https://arxiv.org/abs/1234.5678</id><title>Research paper</title><summary>Paper abstract</summary><published>2026-01-01</published></entry></feed>';
    else if (url.includes("crossref.org")) body = JSON.stringify({ message: { items: [{ title: ["Crossref work"], URL: "https://doi.org/10.1000/example", abstract: "Abstract" }] } });
    else if (url.includes("openalex.org")) body = JSON.stringify({ results: [{ title: "OpenAlex work", doi: "https://doi.org/10.1000/openalex", publication_date: "2026-01-01" }] });
    else if (url.includes("europepmc")) body = JSON.stringify({ resultList: { result: [{ title: "Europe PMC work", doi: "10.1000/pmc", abstractText: "Abstract", firstPublicationDate: "2026-01-01" }] } });
    else if (url.includes("api.stackexchange.com")) body = JSON.stringify({ items: [{ title: "Stack Exchange work", body: "<p>Example</p>", creation_date: 1767225600, last_activity_date: 1767312000, content_license: "CC BY-SA 4.0", score: 8, answer_count: 2, is_answered: true, link: "https://stackoverflow.com/questions/123/example" }] });
    else throw new Error("Unexpected source");
    return { ok: true, headers: { get: () => null }, text: async () => body };
  };
  try {
    const report = await researchPublicSources("general knowledge");
    assert.equal(report.sourceCount, 6);
    assert.deepEqual(report.sourceCoverage.map(item => item.status), ["available", "available", "available", "available", "available", "available"]);
    assert.equal(report.failures.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("research pipeline includes Stack Exchange technical knowledge and tracks six sources", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    let body;
    if (url.includes("wikipedia.org")) body = JSON.stringify({ query: { pages: { 1: { pageid: 1, title: "Knowledge", extract: "Reference summary" } } } });
    else if (url.includes("arxiv.org")) body = '<feed><entry><id>https://arxiv.org/abs/1234.5678</id><title>Research paper</title><summary>Paper abstract</summary><published>2026-01-01</published></entry></feed>';
    else if (url.includes("crossref.org")) body = JSON.stringify({ message: { items: [{ title: ["Crossref work"], URL: "https://doi.org/10.1000/example", abstract: "Abstract" }] } });
    else if (url.includes("openalex.org")) body = JSON.stringify({ results: [{ title: "OpenAlex work", doi: "https://doi.org/10.1000/openalex", publication_date: "2026-01-01" }] });
    else if (url.includes("europepmc")) body = JSON.stringify({ resultList: { result: [{ title: "Europe PMC work", doi: "10.1000/pmc", abstractText: "Abstract", firstPublicationDate: "2026-01-01" }] } });
    else if (url.includes("api.stackexchange.com")) body = JSON.stringify({ items: [{ title: "Node.js async patterns", body: "<p>Example and explanation</p>", creation_date: 1767225600, last_activity_date: 1767312000, content_license: "CC BY-SA 4.0", score: 12, answer_count: 3, is_answered: true, link: "https://stackoverflow.com/questions/123/node-async" }] });
    else throw new Error("Unexpected source: " + url);
    return { ok: true, headers: { get: () => null }, text: async () => body };
  };
  try {
    const report = await researchPublicSources("Node.js async");
    assert.equal(report.sourceCount, 6);
    assert.deepEqual(report.sourceCoverage.map(item => item.status), ["available", "available", "available", "available", "available", "available"]);
    const stackExchangeItem = report.sources.find(item => item.source === "Stack Exchange" && item.title === "Node.js async patterns");
    assert.ok(stackExchangeItem);
    assert.equal(stackExchangeItem.license, "CC BY-SA 4.0");
    assert.equal(stackExchangeItem.score, 12);
    assert.equal(stackExchangeItem.answerCount, 3);
    assert.equal(stackExchangeItem.isAnswered, true);
    assert.equal(stackExchangeItem.lastActivityAt, new Date(1767312000 * 1000).toISOString());
  } finally {
    globalThis.fetch = originalFetch;
  }
});
