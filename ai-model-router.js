import { limitGroqMessages } from "./groq-prompt-budget.js";

const PROVIDERS = Object.freeze({
  groq: { key: "GROQ_API_KEY", model: "GROQ_MODEL", defaultModel: "openai/gpt-oss-20b", endpoint: "https://api.groq.com/openai/v1/chat/completions" },
  openai: { key: "OPENAI_API_KEY", model: "OPENAI_MODEL", defaultModel: "gpt-4.1-mini", endpoint: "https://api.openai.com/v1/chat/completions" },
  openrouter: { key: "OPENROUTER_API_KEY", model: "OPENROUTER_MODEL", defaultModel: "openai/gpt-4.1-mini", endpoint: "https://openrouter.ai/api/v1/chat/completions" },
  together: { key: "TOGETHER_API_KEY", model: "TOGETHER_MODEL", defaultModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo", endpoint: "https://api.together.xyz/v1/chat/completions" },
  cerebras: { key: "CEREBRAS_API_KEY", model: "CEREBRAS_MODEL", defaultModel: "llama-3.3-70b", endpoint: "https://api.cerebras.ai/v1/chat/completions" }
});

const VALID_ROLES = new Set(["brain", "advisor", "engineer", "skeptic", "developer", "reviewer"]);
const DEFAULT_TIMEOUT_MS = 30000;
const MAX_TIMEOUT_MS = 90000;

function clean(value, max = 120) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function providerConfig(name, env) {
  const definition = PROVIDERS[name];
  if (!definition) return null;
  const apiKey = clean(env[definition.key], 500);
  if (!apiKey) return null;
  return {
    name,
    apiKey,
    model: clean(env[definition.model], 160) || definition.defaultModel,
    endpoint: definition.endpoint
  };
}

export function listAvailableModels(env = process.env) {
  return Object.keys(PROVIDERS).flatMap(name => {
    const config = providerConfig(name, env);
    return config ? [{ provider: name, model: config.model }] : [];
  });
}

export function resolveRoleProvider(role, env = process.env) {
  if (!VALID_ROLES.has(role)) throw new TypeError("Nieznana rola modelu AI.");
  const preferred = clean(env[`AI_MODEL_${role.toUpperCase()}_PROVIDER`], 40).toLowerCase();
  const order = [...new Set([preferred, "groq", "openai", "openrouter", "together", "cerebras"].filter(Boolean))];
  for (const name of order) {
    const config = providerConfig(name, env);
    if (config) return { ...config, fallback: name !== preferred && Boolean(preferred) };
  }
  return null;
}

export function createModelRouter({ env = process.env, fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  if (typeof fetchImpl !== "function") throw new TypeError("Brak funkcji fetch.");
  const safeTimeout = Math.min(MAX_TIMEOUT_MS, Math.max(1000, Number(timeoutMs) || DEFAULT_TIMEOUT_MS));
  const providerQueues = new Map();

  function enqueue(provider, operation) {
    const previous = providerQueues.get(provider) || Promise.resolve();
    const current = previous.then(operation, operation);
    providerQueues.set(provider, current.then(() => undefined, () => undefined));
    return current;
  }

  async function ask({ role, messages, maxTokens = 1200, maxInputChars = 6000, temperature = 0.2 }) {
    if (!VALID_ROLES.has(role)) throw new TypeError("Nieznana rola modelu AI.");
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
      throw new TypeError("Wiadomości modelu muszą być niepustą tablicą do 40 elementów.");
    }
    const selected = resolveRoleProvider(role, env);
    if (!selected) {
      const error = new Error("Brak skonfigurowanego dostawcy modelu AI dla roli: " + role);
      error.code = "AI_MODEL_NOT_CONFIGURED";
      throw error;
    }
    return enqueue(selected.name, async () => {
      const boundedMessages = limitGroqMessages(messages, maxInputChars);
      const response = await fetchImpl(selected.endpoint, {
        method: "POST",
        headers: { Authorization: "Bearer " + selected.apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selected.model,
          messages: boundedMessages,
          max_tokens: Math.min(4000, Math.max(1, Number(maxTokens) || 1200)),
          temperature: Math.min(1, Math.max(0, Number(temperature) || 0))
        }),
        signal: AbortSignal.timeout(safeTimeout)
      });
      if (!response.ok) {
        const error = new Error("Dostawca " + selected.name + " zwrócił HTTP " + response.status);
        error.code = "AI_MODEL_PROVIDER_ERROR";
        error.status = response.status;
        throw error;
      }
      const data = await response.json();
      const reportedModel = clean(data?.model, 160) || null;
      const text = data?.choices?.[0]?.message?.content;
      if (typeof text !== "string" || !text.trim()) {
        const error = new Error("Dostawca " + selected.name + " zwrócił pustą lub nieprawidłową odpowiedź.");
        error.code = "AI_MODEL_INVALID_RESPONSE";
        throw error;
      }
      return {
        content: text,
        provider: selected.name,
        model: selected.model,
        reportedModel,
        modelVerification: reportedModel ? "upstream_reported" : "request_configured",
        fallback: selected.fallback,
        usage: data.usage && typeof data.usage === "object" ? {
          promptTokens: Number.isFinite(data.usage.prompt_tokens) ? data.usage.prompt_tokens : null,
          completionTokens: Number.isFinite(data.usage.completion_tokens) ? data.usage.completion_tokens : null,
          totalTokens: Number.isFinite(data.usage.total_tokens) ? data.usage.total_tokens : null
        } : null
      };
    });
  }

  return Object.freeze({ ask, listAvailable: () => listAvailableModels(env) });
}
