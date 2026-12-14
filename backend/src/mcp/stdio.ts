#!/usr/bin/env node
/**
 * ModelDeck MCP stdio bridge — spawn this from any IDE.
 *
 *   Cursor / VS Code / Claude Desktop → stdio → this file → REST → backend
 *
 * Why a bridge instead of importing the server? An IDE spawns the MCP server
 * as a local child process; the ModelDeck backend may run on another host or
 * inside Docker. HTTP keeps both layouts working with one file.
 *
 * Env:
 *   MODELDECK_URL    backend origin, default http://127.0.0.1:8787
 *   MODELDECK_TOKEN  `modeldeck:token` from localStorage ( DevTools →
 *                    Application → Local Storage → modeldeck:token ), or any
 *                    JWT from POST /api/auth/login.
 *
 * Config examples live in mcp.json / .vscode/mcp.json /
 * claude_desktop_config.example.json at the repo root.
 *
 * Local dev:
 *   MODELDECK_TOKEN=… npx tsx src/mcp/stdio.ts
 * Compiled:
 *   MODELDECK_TOKEN=… node dist/mcp/stdio.js
 */

import { TOOLS, RESOURCES, PROMPTS, MCP_PROTOCOL_VERSION } from "./catalog.js";

const BASE = (process.env["MODELDECK_URL"] ?? "http://127.0.0.1:8787").replace(/\/$/, "");
const TOKEN = process.env["MODELDECK_TOKEN"] ?? "";

const SERVER_INFO = { name: "modeldeck", version: "0.2.0" };

const textResult = (value: unknown) => ({
  content: [{ type: "text", text: JSON.stringify(value, null, 1) }],
});

/** Call the backend REST API and return parsed JSON. */
const api = async (path: string, init?: RequestInit): Promise<unknown> => {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(TOKEN ? { authorization: `Bearer ${TOKEN}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof body["message"] === "string"
        ? body["message"]
        : `HTTP ${res.status} on ${path}`,
    );
  }
  return body;
};

/** One REST round-trip per MCP tool — mirrors mcp/executor.ts over HTTP. */
const callTool = async (name: string, args: Record<string, unknown>): Promise<unknown> => {
  switch (name) {
    case "list_models": {
      const q = new URLSearchParams();
      void q;
      const body = (await api("/api/studio/models")) as {
        models: unknown[];
        providers: unknown;
      };
      let models = body.models as Array<{ task?: string; key: string; displayName: string }>;
      if (typeof args["task"] === "string") {
        models = models.filter((m) => m.task === args["task"]);
      }
      if (typeof args["search"] === "string") {
        const s = (args["search"] as string).toLowerCase();
        models = models.filter(
          (m) => m.key.toLowerCase().includes(s) || m.displayName.toLowerCase().includes(s),
        );
      }
      return { models, count: models.length, providers: body.providers };
    }
    case "get_model": {
      const body = (await api("/api/studio/models")) as { models: unknown[] };
      const found = (body.models as Array<{ key: string }>).find((m) => m.key === args["modelKey"]);
      if (!found) throw new Error(`Unknown model "${String(args["modelKey"] ?? "")}".`);
      return found;
    }
    case "estimate_cost":
      return api(
        `/api/studio/models`,
      ).then((body) => {
        const models = (body as { models: Array<{ key: string; defaultPrice?: number; defaultPriceUsd?: number }> }).models;
        const found = models.find((m) => m.key === args["modelKey"]);
        if (!found) throw new Error(`Unknown model "${String(args["modelKey"] ?? "")}".`);
        return { modelKey: found.key, credits: found.defaultPrice, providerUsd: found.defaultPriceUsd };
      });
    case "generate":
    case "generate_image":
    case "generate_video":
      return api("/api/studio/generate", {
        method: "POST",
        body: JSON.stringify({
          modelKey: args["modelKey"],
          prompt: args["prompt"],
          images: args["images"],
          aspectRatio: args["aspectRatio"],
          resolution: args["resolution"],
          duration: args["duration"],
          seed: args["seed"],
        }),
      });
    case "upscale": {
      const imageUrl = args["imageUrl"] as string | undefined;
      const videoUrl = args["videoUrl"] as string | undefined;
      const modelKey =
        (args["modelKey"] as string | undefined) ??
        (videoUrl && !imageUrl ? "topaz-video-upscale" : "topaz-image-upscale");
      return api("/api/studio/generate", {
        method: "POST",
        body: JSON.stringify({
          modelKey,
          images: imageUrl ? [imageUrl] : undefined,
          extra: videoUrl ? { video_url: videoUrl } : undefined,
        }),
      });
    }
    case "job_status":
      return api(`/api/studio/status/${args["jobId"]}`);
    case "list_jobs":
      return api("/api/studio/jobs");
    case "library":
      return api("/api/studio/library");
    case "credit_balance":
      return api("/api/studio/credits");
    case "list_characters":
    case "list_avatars":
      return api("/api/studio/influencers");
    case "get_character":
      return api(`/api/studio/influencers/${args["idOrHandle"]}`);
    case "create_character":
      return api("/api/studio/influencers", {
        method: "POST",
        body: JSON.stringify({
          handle: args["handle"],
          name: args["name"],
          description: args["description"],
          image: args["image"],
          buildKit: args["buildKit"] ?? true,
        }),
      });
    case "update_character":
      return api(`/api/studio/influencers/${args["id"]}`, {
        method: "PATCH",
        body: JSON.stringify({ name: args["name"], description: args["description"], image: args["image"] }),
      });
    case "delete_character":
      return api(`/api/studio/influencers/${args["id"]}`, { method: "DELETE" });
    case "list_templates":
      return api("/api/studio/templates");
    case "claim_template":
      return api(`/api/studio/templates/${args["templateId"]}/claim`, { method: "POST", body: "{}" });
    case "list_canvases":
      return api("/api/studio/canvases");
    case "get_canvas":
      return api(`/api/studio/canvases/${args["canvasId"]}`);
    case "create_canvas":
      return api("/api/studio/canvases", { method: "POST", body: JSON.stringify({ name: args["name"] ?? "" }) });
    case "update_canvas":
      return api(`/api/studio/canvases/${args["canvasId"]}`, {
        method: "PATCH",
        body: JSON.stringify({ name: args["name"], nodes: args["nodes"] }),
      });
    case "run_canvas_node":
      return api(`/api/studio/canvases/${args["canvasId"]}/run`, {
        method: "POST",
        body: JSON.stringify({ nodeId: args["nodeId"] }),
      });
    case "get_canvas_node":
      return api(`/api/studio/canvases/${args["canvasId"]}/node/${args["nodeId"]}`);
    case "list_workflows":
      return api("/api/studio/workflows");
    case "create_workflow":
      return api("/api/studio/workflows", {
        method: "POST",
        body: JSON.stringify({ name: args["name"], modelKey: args["modelKey"], prompt: args["prompt"] }),
      });
    case "run_workflow": {
      const w = (await api("/api/studio/workflows")) as {
        workflows: Array<{ id: string; modelKey: string; prompt: string }>;
      };
      const found = w.workflows.find((entry) => entry.id === args["workflowId"]);
      if (!found) throw new Error("Unknown workflow.");
      return api("/api/studio/generate", {
        method: "POST",
        body: JSON.stringify({ modelKey: found.modelKey, prompt: found.prompt }),
      });
    }
    case "delete_workflow":
      return api(`/api/studio/workflows/${args["workflowId"]}`, { method: "DELETE" });
    case "agent_plan":
      return api("/api/agent/plan", {
        method: "POST",
        body: JSON.stringify({ chatId: args["chatId"], input: args["input"], autoRun: args["autoRun"] ?? false }),
      });
    case "agent_job_status":
      return api(`/api/agent/jobs/${args["jobId"]}`);
    case "agent_approve":
      return api(`/api/agent/jobs/${args["jobId"]}/approve`, {
        method: "POST",
        body: JSON.stringify({ model: args["model"], prompt: args["prompt"], duration: args["duration"] }),
      });
    case "list_agent_chats":
      return api("/api/agent/chats");
    case "list_agent_skills":
      return api("/api/agent/skills");
    case "list_memories":
      return api("/api/agent/memories");
    case "save_memory":
      return api("/api/agent/memories", {
        method: "POST",
        body: JSON.stringify({ key: args["key"], value: args["value"] }),
      });
    case "list_schedules":
      return api("/api/agent/schedules");
    default:
      throw new Error(`Unknown tool "${name}".`);
  }
};

const readResource = async (uri: string): Promise<unknown> => {
  switch (uri) {
    case "modeldeck://models/catalog":
      return api("/api/studio/models");
    case "modeldeck://credits/balance":
      return api("/api/studio/credits");
    case "modeldeck://library/assets":
      return api("/api/studio/library");
    case "modeldeck://characters/list":
      return api("/api/studio/influencers");
    case "modeldeck://canvases/list":
      return api("/api/studio/canvases");
    case "modeldeck://agent/skills":
      return api("/api/agent/skills");
    default:
      throw new Error(`Unknown resource "${uri}".`);
  }
};

const getPrompt = (name: string, args: Record<string, unknown>) => {
  const brief = String(args["brief"] ?? "[describe the shot]");
  const text = (t: string) => [{ role: "user", content: { type: "text", text: t } }];
  switch (name) {
    case "image_shoot":
      return { messages: text(`Render a still: ${brief}. list_models → estimate_cost → generate_image → poll job_status.`) };
    case "video_shot":
      return { messages: text(`Render a ${String(args["duration"] ?? "5")}s clip: ${brief}. list_models → generate_video → poll job_status.`) };
    case "character_scene":
      return { messages: text(`Character-consistent scene: ${brief}. list_characters → generate_image with the anchor in images[] → poll job_status.`) };
    case "canvas_chain":
      return { messages: text(`Chain: ${brief}. create_canvas → update_canvas with wired nodes → run_canvas_node in order.`) };
    default:
      throw new Error(`Unknown prompt "${name}".`);
  }
};

// ── JSON-RPC over stdio ────────────────────────────────────────────────

const respond = (id: unknown, result: unknown) =>
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);

const respondError = (id: unknown, code: number, message: string) =>
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } })}\n`);

const handle = async (msg: { id?: unknown; method?: string; params?: Record<string, unknown> }) => {
  const id = msg.id ?? null;
  try {
    switch (msg.method) {
      case "initialize":
        return respond(id, {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: { tools: {}, resources: {}, prompts: {} },
          serverInfo: SERVER_INFO,
        });
      case "notifications/initialized":
        return;
      case "ping":
        return respond(id, {});
      case "tools/list":
        return respond(id, { tools: TOOLS });
      case "resources/list":
        return respond(id, { resources: RESOURCES });
      case "prompts/list":
        return respond(id, { prompts: PROMPTS });
      case "tools/call": {
        if (!TOKEN) throw new Error("MODELDECK_TOKEN is not set. Copy modeldeck:token from the studio's localStorage.");
        const result = await callTool(String(msg.params?.["name"] ?? ""), (msg.params?.["arguments"] ?? {}) as Record<string, unknown>);
        return respond(id, textResult(result));
      }
      case "resources/read": {
        if (!TOKEN) throw new Error("MODELDECK_TOKEN is not set.");
        const uri = String(msg.params?.["uri"] ?? "");
        const contents = await readResource(uri);
        return respond(id, { contents: [{ uri, mimeType: "application/json", text: JSON.stringify(contents, null, 1) }] });
      }
      case "prompts/get": {
        const prompt = getPrompt(String(msg.params?.["name"] ?? ""), (msg.params?.["arguments"] ?? {}) as Record<string, unknown>);
        return respond(id, { description: String(msg.params?.["name"] ?? ""), messages: prompt.messages });
      }
      default:
        return respondError(id, -32601, `Unknown method "${msg.method}".`);
    }
  } catch (cause) {
    return respondError(id, -32000, cause instanceof Error ? cause.message : "The MCP call failed.");
  }
};

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk: string) => {
  buffer += chunk;
  const lines = buffer.split("\n");
  buffer = lines.pop() ?? "";
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const msg = JSON.parse(trimmed) as { id?: unknown; method?: string; params?: Record<string, unknown> };
      void handle(msg);
    } catch {
      // Ignore malformed lines; stdio must stay alive.
    }
  }
});
process.stdin.resume();
