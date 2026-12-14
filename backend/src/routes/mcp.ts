/**
 * MCP endpoint — a spec-complete Model Context Protocol server over
 * Streamable HTTP, in the style of FastMCP (declarative catalogue in
 * `mcp/catalog.ts`, shared executor in `mcp/executor.ts`).
 *
 *   POST /api/mcp   JSON-RPC 2.0 (tools, resources, prompts)
 *   GET  /api/mcp   SSE event stream (lets IDE clients probe/discover)
 *   POST /mcp       alias of /api/mcp (bare-host clients)
 *
 * Auth is the same session token as the rest of the API: either
 * `Authorization: Bearer <token>` or `?token=<token>` for SSE clients
 * that cannot set headers on the event stream.
 *
 * Transports serving this same surface:
 *   - Streamable HTTP here (Cursor, VS Code, Claude Desktop remote,
 *     MCP Inspector, any HTTP assistant)
 *   - stdio via `npm run mcp` / `node dist/mcp/stdio.js` (local IDE spawn)
 */

import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AppContext } from "../context.js";
import { verifyToken } from "../auth/token.js";
import { PROMPTS, RESOURCES, TOOLS } from "../mcp/catalog.js";
import { executeTool, getPrompt, readResource, SERVER_INFO } from "../mcp/executor.js";

type JsonRpcId = string | number | null;
interface JsonRpcBody {
  jsonrpc?: string;
  id?: JsonRpcId;
  method?: string;
  params?: Record<string, unknown>;
}

const textResult = (value: unknown) => ({
  content: [{ type: "text", text: JSON.stringify(value, null, 1) }],
});

const ok = (reply: FastifyReply, id: JsonRpcId, result: unknown) =>
  reply.send({ jsonrpc: "2.0", id, result });

const fail = (reply: FastifyReply, id: JsonRpcId, code: number, message: string) =>
  reply.send({ jsonrpc: "2.0", id, error: { code, message } });

/** Bearer header, falling back to ?token= for SSE-side clients. */
const tokenFor = (request: FastifyRequest): string | null => {
  const header = request.headers.authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) {
    return header.slice("Bearer ".length).trim();
  }
  const query = request.query as { token?: unknown };
  return typeof query.token === "string" && query.token.length > 0 ? query.token : null;
};

const userForMcp = (context: AppContext, request: FastifyRequest) => {
  const token = tokenFor(request);
  if (!token) return null;
  const verified = verifyToken(token, context.config.JWT_SECRET);
  if (!verified.ok) return null;
  return context.users.findById(verified.claims.sub) ?? null;
};

const handleRpc = async (
  context: AppContext,
  request: FastifyRequest,
  reply: FastifyReply,
  body: JsonRpcBody,
): Promise<FastifyReply> => {
  if (body?.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return reply
      .code(400)
      .send({ jsonrpc: "2.0", error: { code: -32600, message: "Invalid JSON-RPC request." }, id: body?.id ?? null });
  }
  const id: JsonRpcId = body.id ?? null;
  const params = body.params ?? {};

  switch (body.method) {
    case "initialize":
      return ok(reply, id, {
        protocolVersion: SERVER_INFO.protocolVersion,
        capabilities: { tools: {}, resources: {}, prompts: {} },
        serverInfo: { name: SERVER_INFO.name, version: SERVER_INFO.version },
      });

    case "notifications/initialized":
      return reply.code(202).send();

    case "ping":
      return ok(reply, id, {});

    case "tools/list":
      return ok(reply, id, { tools: TOOLS });

    case "resources/list":
      return ok(reply, id, { resources: RESOURCES });

    case "prompts/list":
      return ok(reply, id, { prompts: PROMPTS });

    case "tools/call":
    case "resources/read":
    case "prompts/get": {
      const user = userForMcp(context, request);
      if (!user) return fail(reply, id, -32001, "Sign in required: pass Authorization: Bearer <token>.");
      try {
        if (body.method === "tools/call") {
          const result = await executeTool(context, user, String(params["name"] ?? ""), params["arguments"] ?? {});
          return ok(reply, id, textResult(result));
        }
        if (body.method === "resources/read") {
          const contents = await readResource(context, user, String(params["uri"] ?? ""));
          return ok(reply, id, {
            contents: [
              {
                uri: String(params["uri"] ?? ""),
                mimeType: "application/json",
                text: JSON.stringify(contents, null, 1),
              },
            ],
          });
        }
        const prompt = await getPrompt(
          context,
          user,
          String(params["name"] ?? ""),
          (params["arguments"] ?? {}) as Record<string, unknown>,
        );
        return ok(reply, id, { description: String(params["name"] ?? ""), messages: prompt.messages });
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "The MCP call failed.";
        const unknownTool = message.startsWith("Unknown tool");
        return fail(reply, id, unknownTool ? -32601 : -32000, message);
      }
    }

    default:
      return fail(reply, id, -32601, `Unknown method "${body.method}".`);
  }
};

export const registerMcpRoutes = (app: FastifyInstance, context: AppContext): void => {
  const post = async (request: FastifyRequest, reply: FastifyReply) =>
    handleRpc(context, request, reply, (request.body ?? {}) as JsonRpcBody);

  // Batch support: some clients send an array of requests.
  const postBatch = async (request: FastifyRequest, reply: FastifyReply) => {
    if (Array.isArray(request.body)) {
      const out: unknown[] = [];
      for (const item of request.body as JsonRpcBody[]) {
        const fake = { send: (v: unknown) => v, code: () => ({ send: (v: unknown) => v }) };
        out.push(await handleRpc(context, request, fake as unknown as FastifyReply, item));
      }
      return reply.send(out);
    }
    return post(request, reply);
  };

  app.post("/api/mcp", postBatch);
  app.post("/mcp", postBatch);

  // SSE discovery stream: keeps IDE clients that probe GET happy and emits
  // the server identity + catalogue version as the first event.
  const sse = async (request: FastifyRequest, reply: FastifyReply) => {
    const user = userForMcp(context, request);
    if (!user) {
      return reply.code(401).send({ error: "unauthorized", message: "Sign in required." });
    }
    reply.raw.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive",
      "access-control-allow-origin": "*",
    });
    reply.raw.write(
      `event: endpoint\ndata: ${JSON.stringify({ endpoint: "/api/mcp", server: SERVER_INFO, tools: TOOLS.length, resources: RESOURCES.length, prompts: PROMPTS.length })}\n\n`,
    );
    const timer = setInterval(() => {
      try {
        reply.raw.write(": keep-alive\n\n");
      } catch {
        clearInterval(timer);
      }
    }, 25_000);
    request.raw.on("close", () => clearInterval(timer));
    return reply;
  };

  app.get("/api/mcp", sse);
  app.get("/mcp", sse);

  // Capability document for humans and for clients that fetch before dialing.
  app.get("/api/mcp/capabilities", async () => ({
    server: SERVER_INFO,
    endpoint: "/api/mcp",
    transports: ["streamable-http", "sse", "stdio"],
    tools: TOOLS.map((t) => t.name),
    resources: RESOURCES.map((r) => r.uri),
    prompts: PROMPTS.map((p) => p.name),
  }));
};
