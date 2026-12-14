import { useEffect, useMemo, useState } from "react";
import { api, readToken } from "../lib/api";

/**
 * MCP & CLI — the whole studio, drivable from any assistant.
 *
 * One FastMCP-style catalogue (backend/src/mcp/catalog.ts) served over three
 * transports: Streamable HTTP, SSE discovery, and a stdio bridge for local
 * IDE spawns. This page renders that surface live and hands out per-IDE
 * configs with copy buttons.
 */

type Tab = "claude" | "cursor" | "vscode" | "http";

const TOOL_GROUPS: Array<{ title: string; tools: Array<{ name: string; line: string }> }> = [
  {
    title: "Catalogue & pricing",
    tools: [
      { name: "list_models", line: "Every model, filterable by task, with cost and inputs." },
      { name: "get_model", line: "Full detail for one model: tiers, durations, availability." },
      { name: "estimate_cost", line: "Price a run in USD + credits before spending anything." },
    ],
  },
  {
    title: "Generation",
    tools: [
      { name: "generate", line: "Any generation. Returns a job id; poll job_status." },
      { name: "generate_image", line: "Stills (text-to-image / edit). Returns a job id." },
      { name: "generate_video", line: "Clips (text / image / video to video). Returns a job id." },
      { name: "upscale", line: "Topaz / SeedVR upscale for a still or a clip." },
      { name: "job_status", line: "Poll a job: queued → running → completed / failed + outputs." },
      { name: "list_jobs", line: "Recent generation jobs, newest first." },
      { name: "library", line: "Finished outputs — the media library." },
      { name: "credit_balance", line: "Remaining credit balance." },
    ],
  },
  {
    title: "Characters & looks",
    tools: [
      { name: "list_characters", line: "Saved cast with identity kits (list_avatars is its alias)." },
      { name: "get_character", line: "One character by id or @handle, with kit + spec." },
      { name: "create_character", line: "Save a face; builds turnaround + full-body kit." },
      { name: "update_character", line: "Rename / re-describe / swap the anchor." },
      { name: "delete_character", line: "Delete a character." },
      { name: "list_templates", line: "44 ready-made starter looks." },
      { name: "claim_template", line: "Claim a look into your cast." },
    ],
  },
  {
    title: "Canvases & workflows",
    tools: [
      { name: "list_canvases", line: "Saved node-graph boards." },
      { name: "get_canvas", line: "One canvas with every node's resolved references." },
      { name: "create_canvas", line: "New empty board for a chained run." },
      { name: "update_canvas", line: "Save nodes: prompts, models, wires." },
      { name: "run_canvas_node", line: "Run one node (wires resolve to references). Returns a job id." },
      { name: "get_canvas_node", line: "Read a node's latest result." },
      { name: "list_workflows", line: "Saved recipes: model + prompt + settings." },
      { name: "create_workflow", line: "Save a recipe for reuse." },
      { name: "run_workflow", line: "Run a recipe. Returns a job id." },
      { name: "delete_workflow", line: "Delete a recipe." },
    ],
  },
  {
    title: "Agent (plan → approve → run)",
    tools: [
      { name: "agent_plan", line: "Describe the shot; get back a model + prompt + duration plan." },
      { name: "agent_job_status", line: "Plan/run status with outputs when complete." },
      { name: "agent_approve", line: "Approve (optionally overriding) and run." },
      { name: "list_agent_chats", line: "Agent sessions." },
      { name: "list_agent_skills", line: "What the agent can do." },
      { name: "list_memories", line: "Facts the agent keeps for every plan." },
      { name: "save_memory", line: "Remember a fact (style, cast, aspect…)." },
      { name: "list_schedules", line: "Recurring agent jobs." },
    ],
  },
];

const RESOURCES = [
  "modeldeck://models/catalog",
  "modeldeck://credits/balance",
  "modeldeck://library/assets",
  "modeldeck://characters/list",
  "modeldeck://canvases/list",
  "modeldeck://agent/skills",
];

const PROMPTS = ["image_shoot", "video_shot", "character_scene", "canvas_chain"];

export const McpPage = () => {
  const [providers, setProviders] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("claude");
  const [liveTools, setLiveTools] = useState<number | null>(null);
  const [testResult, setTestResult] = useState<string>("Not tested yet.");
  const [testing, setTesting] = useState(false);

  const origin = window.location.origin;
  const tokenHint = "<paste modeldeck:token>";

  useEffect(() => {
    void (async () => {
      try {
        const { providers: list } = await api.models();
        setProviders(list);
      } catch {
        /* the page still renders without them */
      }
      try {
        const caps = await api.capabilities();
        if (Array.isArray(caps.tools)) setLiveTools(caps.tools.length);
      } catch {
        /* capabilities need a signed-in session; static list below still shows */
      }
    })();
  }, []);

  const configs = useMemo(() => {
    const stdioArgs = ["-y", "tsx", "<repo>/backend/src/mcp/stdio.ts"];
    return {
      claude: JSON.stringify(
        {
          mcpServers: {
            modeldeck: {
              command: "npx",
              args: stdioArgs,
              env: { MODELDECK_URL: origin, MODELDECK_TOKEN: tokenHint },
            },
          },
        },
        null,
        2,
      ),
      cursor: JSON.stringify(
        {
          mcpServers: {
            "modeldeck-stdio": {
              command: "npx",
              args: stdioArgs,
              env: { MODELDECK_URL: origin, MODELDECK_TOKEN: tokenHint },
            },
            "modeldeck-http": {
              url: `${origin}/api/mcp`,
              headers: { Authorization: `Bearer ${tokenHint}` },
            },
          },
        },
        null,
        2,
      ),
      vscode: JSON.stringify(
        {
          servers: {
            "modeldeck-stdio": {
              command: "npx",
              args: stdioArgs,
              env: { MODELDECK_URL: origin, MODELDECK_TOKEN: tokenHint },
            },
            "modeldeck-http": {
              type: "http",
              url: `${origin}/api/mcp`,
              headers: { Authorization: `Bearer ${tokenHint}` },
            },
          },
        },
        null,
        2,
      ),
      http: JSON.stringify(
        {
          mcpServers: {
            modeldeck: {
              type: "http",
              url: `${origin}/api/mcp`,
              headers: { Authorization: `Bearer ${tokenHint}` },
            },
          },
        },
        null,
        2,
      ),
    } satisfies Record<Tab, string>;
  }, [origin]);

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  };

  const runConnectionTest = async () => {
    setTesting(true);
    try {
      const token = readToken();
      if (!token) {
        setTestResult("Not signed in — sign in to the studio first, then test.");
        return;
      }
      const headers = {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      };
      const init = await (
        await fetch(`${origin}/api/mcp`, {
          method: "POST",
          headers,
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
        })
      ).json() as { result?: { serverInfo?: { name?: string; version?: string } } };
      const tools = await (
        await fetch(`${origin}/api/mcp`, {
          method: "POST",
          headers,
          body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
        })
      ).json() as { result?: { tools?: unknown[] } };
      const count = tools.result?.tools?.length ?? 0;
      setTestResult(
        `Connected to ${init.result?.serverInfo?.name ?? "modeldeck"} ` +
          `v${init.result?.serverInfo?.version ?? "?"} — ${count} tools live.`,
      );
      if (count > 0) setLiveTools(count);
    } catch (cause) {
      setTestResult(cause instanceof Error ? cause.message : "Connection failed.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <main className="page">
      <span className="eyebrow">MCP & CLI</span>
      <h1 style={{ marginTop: 12 }}>Drive ModelDeck from any assistant</h1>
      <p className="muted">
        One FastMCP-style server — {liveTools ?? 36} tools, 6 resources, 4 prompts — over
        Streamable HTTP, SSE and stdio. Point Claude, Cursor or VS Code at it and ask for
        stills and clips from the chat you already use. Full guide:{" "}
        <code className="code">docs/MCP.md</code>
      </p>

      <h2 style={{ marginTop: 30 }}>Connection</h2>
      <div className="card">
        <code className="code">{origin}/api/mcp</code>
        <div className="row" style={{ marginTop: 10 }}>
          <button type="button" className="outline sm" onClick={() => void runConnectionTest()} disabled={testing}>
            {testing ? "Testing…" : "Test connection"}
          </button>
          <button type="button" className="outline sm" onClick={() => void copy("endpoint", `${origin}/api/mcp`)}>
            {copied === "endpoint" ? "Copied" : "Copy endpoint"}
          </button>
          <span className="muted small">{testResult}</span>
        </div>
      </div>

      <h2 style={{ marginTop: 30 }}>IDE setup</h2>
      <div className="row" style={{ marginBottom: 12 }}>
        {(["claude", "cursor", "vscode", "http"] as const).map((key) => (
          <button
            key={key}
            type="button"
            className={tab === key ? "sm" : "outline sm"}
            onClick={() => setTab(key)}
          >
            {key === "claude" ? "Claude Desktop" : key === "cursor" ? "Cursor" : key === "vscode" ? "VS Code" : "Generic HTTP"}
          </button>
        ))}
      </div>
      <div className="card">
        <pre className="code">{configs[tab]}</pre>
        <div className="row" style={{ marginTop: 10 }}>
          <button type="button" className="outline sm" onClick={() => void copy(`config-${tab}`, configs[tab])}>
            {copied === `config-${tab}` ? "Copied" : "Copy configuration"}
          </button>
          <button
            type="button"
            className="outline sm"
            onClick={() => void copy("token-hint", "DevTools → Application → Local Storage → modeldeck:token")}
          >
            {copied === "token-hint" ? "Copied" : "Where is my token?"}
          </button>
        </div>
        <p className="muted small" style={{ marginTop: 8 }}>
          {tab === "claude" && "Paste into your claude_desktop_config.json, replace <repo> and the token, restart Claude Desktop."}
          {tab === "cursor" && "Paste into .cursor/mcp.json (a starter is already in the repo). Restart the MCP server from Cursor settings."}
          {tab === "vscode" && "Paste into .vscode/mcp.json (a starter is already in the repo). Command Palette → MCP: List Servers."}
          {tab === "http" && "Works with any Streamable-HTTP client, including the MCP Inspector."}
        </p>
      </div>

      {TOOL_GROUPS.map((group) => (
        <div key={group.title}>
          <h2 style={{ marginTop: 30 }}>{group.title}</h2>
          <div className="cards">
            {group.tools.map((tool) => (
              <article key={tool.name} className="card">
                <div className="body">
                  <strong>{tool.name}</strong>
                  <span className="muted small">{tool.line}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      ))}

      <h2 style={{ marginTop: 30 }}>Resources</h2>
      <div className="row">
        {RESOURCES.map((uri) => (
          <span key={uri} className="chip">{uri}</span>
        ))}
      </div>

      <h2 style={{ marginTop: 30 }}>Prompts</h2>
      <div className="row">
        {PROMPTS.map((prompt) => (
          <span key={prompt} className="chip">{prompt}</span>
        ))}
      </div>

      <h2 style={{ marginTop: 30 }}>Providers on this host</h2>
      <div className="row">
        {Object.entries(providers).map(([id, ready]) => (
          <span key={id} className={ready ? "chip ok" : "chip off"}>
            {id}: {ready ? "configured" : "no key on this host"}
          </span>
        ))}
      </div>
    </main>
  );
};
