const originalFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input?.url;
  if (url === "https://api.groq.com/openai/v1/chat/completions") {
    return new Response(JSON.stringify({
      choices: [{ message: { content: "Kontrolowana odpowiedź testowa." } }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  }
  return originalFetch(input, init);
};
