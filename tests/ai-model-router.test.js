import test from "node:test";
import assert from "node:assert/strict";
import { createModelRouter, listAvailableModels, resolveRoleProvider } from "../ai-model-router.js";

const env = {
  GROQ_API_KEY: "groq-secret",
  GROQ_MODEL: "model-groq",
  OPENAI_API_KEY: "openai-secret",
  OPENAI_MODEL: "model-openai",
  AI_MODEL_ADVISOR_PROVIDER: "openai"
};

test("router wykrywa skonfigurowane modele bez ujawniania kluczy", () => {
  assert.deepEqual(listAvailableModels(env), [
    { provider: "groq", model: "model-groq" },
    { provider: "openai", model: "model-openai" }
  ]);
  assert.equal(JSON.stringify(listAvailableModels(env)).includes("secret"), false);
});

test("rola może wskazać innego dostawcę niż domyślny", () => {
  assert.equal(resolveRoleProvider("advisor", env).name, "openai");
  assert.equal(resolveRoleProvider("brain", env).name, "groq");
});

test("nieznana rola jest odrzucana", () => {
  assert.throws(() => resolveRoleProvider("root", env), TypeError);
});

test("brak kluczy nie udaje dostępności modelu", async () => {
  const router = createModelRouter({ env: {}, fetchImpl: async () => { throw new Error("nie powinno być wywołania"); } });
  assert.deepEqual(router.listAvailable(), []);
  await assert.rejects(() => router.ask({ role: "brain", messages: [{ role: "user", content: "test" }] }), error => error.code === "AI_MODEL_NOT_CONFIGURED");
});

test("router wysyła żądanie do wybranego dostawcy i zwraca metadane użycia", async () => {
  let request;
  const router = createModelRouter({
    env,
    fetchImpl: async (url, options) => {
      request = { url, options };
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: "Odpowiedź Doradcy" } }], usage: { prompt_tokens: 12, completion_tokens: 7, total_tokens: 19 } })
      };
    }
  });
  const result = await router.ask({ role: "advisor", messages: [{ role: "user", content: "oceń plan" }] });
  assert.equal(request.url, "https://api.openai.com/v1/chat/completions");
  assert.equal(request.options.headers.Authorization, "Bearer openai-secret");
  assert.equal(result.content, "Odpowiedź Doradcy");
  assert.equal(result.provider, "openai");
  assert.equal(result.model, "model-openai");
  assert.deepEqual(result.usage, { promptTokens: 12, completionTokens: 7, totalTokens: 19 });
});

test("router nie akceptuje dowolnego endpointu ani pustych wiadomości", async () => {
  const router = createModelRouter({ env });
  await assert.rejects(() => router.ask({ role: "brain", messages: [] }), TypeError);
  const result = resolveRoleProvider("brain", { GROQ_API_KEY: "x", AI_MODEL_BRAIN_PROVIDER: "https://attacker.invalid" });
  assert.equal(result.name, "groq");
  assert.equal(result.endpoint, "https://api.groq.com/openai/v1/chat/completions");
});
