import crypto from "node:crypto";

const RECIPIENTS = new Set(["brain", "engineer"]);
const TYPES = new Set(["analysis_result", "review_result", "improvement_proposal", "status_update"]);

export function constantTimeTokenMatch(supplied, expected) {
  if (typeof supplied !== "string" || typeof expected !== "string" || !expected) return false;
  const left = Buffer.from(supplied);
  const right = Buffer.from(expected);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function validateIntegrationReply(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Treść musi być obiektem JSON." };
  }
  const recipient = typeof input.recipient === "string" ? input.recipient.trim() : "";
  const type = typeof input.type === "string" ? input.type.trim() : "";
  const topic = typeof input.topic === "string" ? input.topic.trim() : "";
  const content = typeof input.content === "string" ? input.content.trim() : "";
  const correlationId = input.correlationId == null
    ? null
    : typeof input.correlationId === "string" ? input.correlationId.trim() : undefined;

  if (!RECIPIENTS.has(recipient)) return { ok: false, error: "Niedozwolony odbiorca." };
  if (!TYPES.has(type)) return { ok: false, error: "Niedozwolony typ wiadomości." };
  if (!topic || topic.length > 160) return { ok: false, error: "Temat jest wymagany i może mieć maksymalnie 160 znaków." };
  if (!content || content.length > 5000) return { ok: false, error: "Treść jest wymagana i może mieć maksymalnie 5000 znaków." };
  if (correlationId === undefined || (correlationId !== null && correlationId.length > 100)) {
    return { ok: false, error: "Nieprawidłowy identyfikator korelacji." };
  }
  return { ok: true, value: { recipient, type, topic, content, correlationId: correlationId || null } };
}
