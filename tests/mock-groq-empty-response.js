const originalFetch = globalThis.fetch.bind(globalThis);
let transientAttempts = 0;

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
