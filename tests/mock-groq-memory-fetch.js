const originalFetch = globalThis.fetch.bind(globalThis);

globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input?.url;
  if (url === "https://api.groq.com/openai/v1/chat/completions") {
    const requestBody = typeof init?.body === "string" ? init.body : "";
    const content = requestBody.includes("E2E_VERIFIED_MEMORY_MARKER")
      ? "MEMORY_CONTEXT_INCLUDED"
      : "MEMORY_CONTEXT_MISSING";
    return new Response(JSON.stringify({
      choices: [{ message: { content } }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  }
  return originalFetch(input, init);
};
