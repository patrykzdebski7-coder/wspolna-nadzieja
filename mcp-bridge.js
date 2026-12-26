import crypto from "node:crypto";

const PROTOCOL_VERSION = "2025-03-26";
const SERVER_INFO = { name: "wspolna-nadzieja", version: "0.1.0" };
const TOOLS = [
  {
    name: "send_message_to_brain",
    description: "Send a message to the Wspolna Nadzieja Brain agent. The message is queued for the Brain worker; this tool does not approve tasks, change code, deploy services, or perform external actions.",
    inputSchema: {
      type: "object",
      properties: {
        message: { type: "string", minLength: 1, maxLength: 5000, description: "Message for the Brain agent." },
        conversationId: { type: "string", maxLength: 100, description: "Optional conversation identifier for grouping related messages." }
      },
      required: ["message"],
      additionalProperties: false
    }
  },
  {
    name: "get_brain_message_result",
    description: "Read the status and reply for a message previously queued to the Brain agent. Only Brain-recipient messages can be read.",
    inputSchema: {
      type: "object",
      properties: {
        messageId: { type: "string", minLength: 1, maxLength: 100, description: "ID returned by send_message_to_brain." }
      },
      required: ["messageId"],
      additionalProperties: false
    }
  }
];

function response(id, result) {
  return { status: 200, body: { jsonrpc: "2.0", id, result } };
}
function rpcError(id, code, message) {
  return { status: 200, body: { jsonrpc: "2.0", id, error: { code, message } } };
}
function toolText(value, isError = false) {
  return { content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }], ...(isError ? { isError: true } : {}) };
}
function validObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export async function dispatchMcpRequest(body, { pool, audit = async () => {} } = {}) {
  if (!validObject(body) || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return rpcError(body?.id ?? null, -32600, "Invalid JSON-RPC request.");
  }
  const hasId = Object.prototype.hasOwnProperty.call(body, "id");
  const id = body.id ?? null;
  if (hasId && !(typeof id === "string" || (typeof id === "number" && Number.isFinite(id)))) {
    return rpcError(null, -32600, "Invalid JSON-RPC request ID.");
  }
  if (!hasId) {
    // MCP notifications do not receive JSON-RPC response bodies.
    return { status: 202, body: null };
  }

  if (body.method === "initialize") {
    const requested = body.params?.protocolVersion;
    const protocolVersion = requested === "2024-11-05" ? requested : PROTOCOL_VERSION;
    return response(id, {
      protocolVersion,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO
    });
  }
  if (body.method === "ping") return response(id, {});
  if (body.method === "tools/list") return response(id, { tools: TOOLS });
  if (body.method !== "tools/call") return rpcError(id, -32601, "Method not found.");
  if (!validObject(body.params) || typeof body.params.name !== "string") {
    return rpcError(id, -32602, "Invalid tools/call parameters.");
  }

  const args = body.params.arguments ?? {};
  if (!validObject(args)) return response(id, { ...toolText("Tool arguments must be a JSON object.", true) });

  try {
    if (body.params.name === "send_message_to_brain") {
      const message = typeof args.message === "string" ? args.message.trim() : "";
      if (!message || message.length > 5000) return response(id, toolText("Message must contain 1 to 5000 characters.", true));
      const conversationId = typeof args.conversationId === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(args.conversationId)
        ? args.conversationId : crypto.randomUUID();
      const messageId = crypto.randomUUID();
      await pool.query(
        `INSERT INTO agent_messages(id,sender,recipient,message_type,topic,content,correlation_id)
         VALUES($1,'system','brain','analysis_request',$2,$3,$4)`,
        [messageId, "ChatGPT MCP bridge", message, conversationId]
      );
      await audit("mcp_bridge_message_queued", messageId, { conversationId, inputChars: message.length });
      return response(id, toolText({
        messageId,
        agent: "brain",
        status: "queued",
        conversationId,
        nextStep: "Call get_brain_message_result with this messageId to check for the Brain reply."
      }));
    }

    if (body.params.name === "get_brain_message_result") {
      const messageId = typeof args.messageId === "string" ? args.messageId.trim() : "";
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(messageId)) {
        return response(id, toolText("A valid messageId is required.", true));
      }
      const result = await pool.query(
        `SELECT request.id AS "messageId", request.status,
                request.attempt_count AS "attemptCount",
                request.last_error AS "lastError",
                request.correlation_id AS "conversationId",
                request.created_at AS "createdAt",
                request.processed_at AS "processedAt",
                reply.content AS answer,
                reply.created_at AS "replyCreatedAt"
         FROM agent_messages AS request
         LEFT JOIN agent_messages AS reply
           ON reply.reply_to = request.id
          AND reply.sender = 'brain'
          AND reply.message_type = 'analysis_result'
         WHERE request.id = $1 AND request.recipient = 'brain'
         ORDER BY reply.created_at DESC NULLS LAST
         LIMIT 1`,
        [messageId]
      );
      if (!result.rowCount) return response(id, toolText("Brain message not found.", true));
      return response(id, toolText(result.rows[0]));
    }

    return response(id, toolText("Unknown tool.", true));
  } catch (error) {
    return response(id, toolText("The Brain operation failed. Try again later.", true));
  }
}
