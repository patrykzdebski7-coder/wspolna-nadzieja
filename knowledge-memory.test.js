import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidKnowledgeClaimId,
  validateKnowledgeClaimInput,
  validateKnowledgeStatusChange
} from "./knowledge-memory.js";

test("accepts bounded claims and normalizes HTTP(S) evidence", () => {
  const result = validateKnowledgeClaimInput({
    claim: "PostgreSQL supports transactions.",
    category: "database",
    confidenceEstimate: 0.7,
    sources: [{ title: "PostgreSQL transactions", url: "https://www.postgresql.org/docs/current/tutorial-transactions.html" }]
  });
  assert.equal(result.ok, true);
  assert.equal(result.value.sources.length, 1);
  assert.equal(result.value.confidenceEstimate, 0.7);
  assert.equal(result.value.supersedesId, null);
});

test("rejects malformed claims, confidence and unsafe source URLs", () => {
  assert.equal(validateKnowledgeClaimInput({ claim: "short" }).ok, false);
  assert.equal(validateKnowledgeClaimInput({ claim: "A sufficiently long claim", confidenceEstimate: 1.1 }).ok, false);
  assert.equal(validateKnowledgeClaimInput({ claim: "A sufficiently long claim", supersedesId: -1 }).ok, false);
  assert.equal(validateKnowledgeClaimInput({ claim: "A sufficiently long claim", sources: [{ title: "x", url: "javascript:alert(1)" }] }).ok, false);
  assert.equal(validateKnowledgeClaimInput({ claim: "A sufficiently long claim", sources: [{ title: "x", url: "https://user:pass@example.com" }] }).ok, false);
  assert.equal(validateKnowledgeClaimInput({ claim: "A sufficiently long claim", sources: Array(11).fill({ title: "x", url: "https://example.com" }) }).ok, false);
});

test("knowledge IDs validate PostgreSQL BIGINT values without Number precision loss", () => {
  assert.equal(isValidKnowledgeClaimId("1"), true);
  assert.equal(isValidKnowledgeClaimId("9223372036854775807"), true);
  assert.equal(isValidKnowledgeClaimId("0"), false);
  assert.equal(isValidKnowledgeClaimId("9223372036854775808"), false);
  assert.equal(isValidKnowledgeClaimId("1 OR 1=1"), false);
  assert.equal(isValidKnowledgeClaimId("1.2"), false);
});

test("only source-backed claims can be marked supported; verified is never accepted", () => {
  assert.equal(validateKnowledgeStatusChange({ status: "supported", reason: "Source checked" }, []).ok, false);
  assert.equal(validateKnowledgeStatusChange({ status: "supported", reason: "Source checked" }, [{ url: "https://example.com" }]).ok, true);
  assert.equal(validateKnowledgeStatusChange({ status: "verified", reason: "Looks correct" }, [{ url: "https://example.com" }]).ok, false);
  assert.equal(validateKnowledgeStatusChange({ status: "rejected", reason: "   " }).ok, false);
});
