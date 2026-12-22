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

test("router bounds long prompts and preserves the latest user request", async () => {
  let sentMessages;
  const router = createModelRouter({
    env,
    fetchImpl: async (_url, options) => {
      sentMessages = JSON.parse(options.body).messages;
      return { ok: true, json: async () => ({ choices: [{ message: { content: "ok" } }] }) };
    }
  });
  await router.ask({
    role: "brain",
    messages: [
      { role: "system", content: "S".repeat(9000) },
      { role: "user", content: "latest-user-request ".repeat(100) }
    ],
    maxInputChars: 1000
  });
  assert.ok(sentMessages.reduce((sum, item) => sum + item.content.length, 0) <= 1000);
  assert.ok(sentMessages.some(item => item.role === "user" && item.content.includes("latest-user-request")));
});

test("router serializes requests per provider to avoid parallel bursts", async () => {
  let active = 0;
  let maxActive = 0;
  const router = createModelRouter({
    env,
    fetchImpl: async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise(resolve => setTimeout(resolve, 5));
      active -= 1;
      return { ok: true, json: async () => ({ choices: [{ message: { content: "ok" } }] }) };
    }
  });
  await Promise.all([1, 2, 3].map(() => router.ask({
    role: "brain",
    messages: [{ role: "user", content: "test" }]
  })));
  assert.equal(maxActive, 1);
});


test("jawnie wybrany provider bez klucza bezpiecznie przechodzi na Groq", () => {
  const selected = resolveRoleProvider("advisor", {
    AI_MODEL_ADVISOR_PROVIDER: "openai",
    GROQ_API_KEY: "groq-secret"
  });
  assert.equal(selected.name, "groq");
  assert.equal(selected.fallback, true);
  assert.equal(selected.endpoint, "https://api.groq.com/openai/v1/chat/completions");
});

test("brak jakiegokolwiek klucza nie uruchamia dostawcy ani nie ujawnia sekretów", async () => {
  let calls = 0;
  const router = createModelRouter({
    env: { AI_MODEL_BRAIN_PROVIDER: "openai" },
    fetchImpl: async () => { calls += 1; throw new Error("unexpected network call"); }
  });
  await assert.rejects(
    () => router.ask({ role: "brain", messages: [{ role: "user", content: "test" }] }),
    error => error.code === "AI_MODEL_NOT_CONFIGURED"
  );
  assert.equal(calls, 0);
});

test("błąd HTTP dostawcy ma stabilny kod i status", async () => {
  const router = createModelRouter({
    env,
    fetchImpl: async () => ({ ok: false, status: 429 })
  });
  await assert.rejects(
    () => router.ask({ role: "advisor", messages: [{ role: "user", content: "test" }] }),
    error => error.code === "AI_MODEL_PROVIDER_ERROR" && error.status === 429
  );
});


test("chat route uses an available non-Groq fallback selected by the provider router", async () => {
  const { readFileSync } = await import("node:fs");
  const server = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  assert.match(server, /if \(selectedProvider && selectedProvider\.name !== "groq"\)/);
  assert.match(server, /modelInfo = \{ provider: routed\.provider, model: routed\.model, fallback: routed\.fallback \}/);
});


test("advisor prompt accurately describes independently configurable model providers", async () => {
  const { readFileSync } = await import("node:fs");
  const server = readFileSync(new URL("../server.js", import.meta.url), "utf8");
  assert.match(server, /Domyślnie możesz korzystać z tego samego dostawcy i modelu co Mózg/);
  assert.match(server, /jawnie skonfigurować dla Doradcy innego dostawcę lub model/);
  assert.match(server, /Nie zakładaj, który dostawca ani model jest aktywny/);
  assert.doesNotMatch(server, /na tym samym modelu bazowym Groq co Mózg/);
});
