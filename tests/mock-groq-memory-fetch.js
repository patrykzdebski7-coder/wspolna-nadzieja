const originalFetch = globalThis.fetch.bind(globalThis);

globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input?.url;
  if (url === "https://api.groq.com/openai/v1/chat/completions") {
    const requestBody = typeof init?.body === "string" ? init.body : "";
    const hasVerifiedMemory = requestBody.includes("E2E_VERIFIED_MEMORY_MARKER");
    const hasPendingHypothesis = requestBody.includes("E2E_PENDING_MEMORY_MARKER")
      && requestBody.includes("HIPOTEZA DO WERYFIKACJI");
    const hasForbiddenMemory = [
      "E2E_UNVERIFIED_MEMORY_MARKER",
      "E2E_REJECTED_MEMORY_MARKER"
    ].some(marker => requestBody.includes(marker));
    const content = hasForbiddenMemory
      ? "UNVERIFIED_MEMORY_LEAK"
      : hasVerifiedMemory && hasPendingHypothesis
        ? "VERIFIED_MEMORY_WITH_LABELED_HYPOTHESIS"
        : requestBody.includes("E2E_PENDING_MEMORY_MARKER")
          ? "PENDING_MEMORY_NOT_LABELED"
          : "MEMORY_CONTEXT_MISSING";
    return new Response(JSON.stringify({
      choices: [{ message: { content } }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  }
  return originalFetch(input, init);
};
