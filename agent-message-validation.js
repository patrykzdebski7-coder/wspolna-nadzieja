const MODULES = new Set(["brain", "advisor", "engineer", "skeptic", "system"]);
const MESSAGE_TYPES = new Set([
  "analysis_request",
  "analysis_result",
  "review_request",
  "review_result",
  "improvement_proposal",
  "status_update",
  "learning_revision"
]);  "status_update"
]);

export function validateAgentMessage(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Treść wiadomości musi być obiektem JSON." };
  }
  const sender = typeof input.sender === "string" ? input.sender.trim() : "";
  const recipient = typeof input.recipient === "string" ? input.recipient.trim() : "";
  const type = typeof input.type === "string" ? input.type.trim() : "";
  const topic = typeof input.topic === "string" ? input.topic.trim() : "";
  const content = typeof input.content === "string" ? input.content.trim() : "";
  const correlationId = input.correlationId == null ? null
    : typeof input.correlationId === "string" ? input.correlationId.trim() : undefined;

  if (!MODULES.has(sender)) return { ok: false, error: "Nieprawidłowy nadawca." };
  if (!MODULES.has(recipient) || recipient === sender) return { ok: false, error: "Nieprawidłowy odbiorca." };
  if (!MESSAGE_TYPES.has(type)) return { ok: false, error: "Nieprawidłowy typ wiadomości." };
  if (!topic || topic.length > 160) return { ok: false, error: "Temat jest wymagany i może mieć maksymalnie 160 znaków." };
  if (!content || content.length > 5000) return { ok: false, error: "Treść jest wymagana i może mieć maksymalnie 5000 znaków." };
  if (correlationId === undefined || (correlationId !== null && correlationId.length > 100)) {
    return { ok: false, error: "Nieprawidłowy identyfikator korelacji." };
  }

  return {
    ok: true,
    value: { sender, recipient, type, topic, content, correlationId: correlationId || null }
  };
}
