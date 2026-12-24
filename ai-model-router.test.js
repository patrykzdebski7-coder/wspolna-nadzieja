import test from "node:test";
import assert from "node:assert/strict";
import { createModelRouter } from "./ai-model-router.js";

test("records the model identifier reported by the provider", async () => {
  const router = createModelRouter({
    env: {
      OPENAI_API_KEY: "test-key",
      OPENAI_MODEL: "configured-model",
      AI_MODEL_BRAIN_PROVIDER: "openai"
    },
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        model: "provider-reported-model",
        choices: [{ message: { content: "ok" } }],
        usage: { prompt_tokens: 2, completion_tokens: 1, total_tokens: 3 }
      })
    })
  });

  const result = await router.ask({
    role: "brain",
    messages: [{ role: "user", content: "test" }]
  });

  assert.equal(result.provider, "openai");
  assert.equal(result.model, "configured-model");
  assert.equal(result.reportedModel, "provider-reported-model");
  assert.equal(result.modelVerification, "upstream_reported");
  assert.equal(result.content, "ok");
});

test("marks model identity as request-configured when provider omits it", async () => {
  const router = createModelRouter({
    env: {
      OPENAI_API_KEY: "test-key",
      OPENAI_MODEL: "configured-model",
      AI_MODEL_BRAIN_PROVIDER: "openai"
    },
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: "ok" } }]
      })
    })
  });

  const result = await router.ask({
    role: "brain",
    messages: [{ role: "user", content: "test" }]
  });

  assert.equal(result.reportedModel, null);
  assert.equal(result.modelVerification, "request_configured");
});
