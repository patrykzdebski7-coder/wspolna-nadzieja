const originalFetch = globalThis.fetch.bind(globalThis);
let transientAttempts = 0;
let mixedRetryAttempts = 0;

globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input?.url;
  if (url !== "https://api.groq.com/openai/v1/chat/completions") {
    return originalFetch(input, init);
  }

  const request = JSON.parse(String(init?.body || "{}"));
  const userText = (request.messages || [])
    .filter(message => message.role === "user")
    .map(message => String(message.content || ""))
    .join("\n");

  if (userText.includes("RETRY_429_EMPTY_THEN_OK_MARKER")) {
    mixedRetryAttempts += 1;
    if (mixedRetryAttempts === 1) {
      return new Response(JSON.stringify({ error: { message: "rate limited" } }), {
        status: 429,
        headers: { "content-type": "application/json", "retry-after": "0" }
      });
    }
    const content = mixedRetryAttempts === 2 ? "" : "Odpowiedź po dwóch różnych ponowieniach.";
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  }

  if (userText.includes("EMPTY_ALWAYS_MARKER")) {
    return new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  }

  transientAttempts += 1;
  const content = transientAttempts === 1 ? "" : "Odpowiedź po ponowieniu.";
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
};
