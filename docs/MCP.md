# ModelDeck MCP — drive the whole studio from any IDE

One MCP server, three transports, every feature. The catalogue is declared
once in `backend/src/mcp/catalog.ts` (FastMCP-style) and served everywhere:

| Transport | Endpoint / command | Use with |
|---|---|---|
| Streamable HTTP | `POST http://127.0.0.1:8787/api/mcp` (alias `POST /mcp`) | Cursor, VS Code, MCP Inspector, any HTTP client |
| SSE discovery | `GET http://127.0.0.1:8787/api/mcp` | IDE clients that probe the stream first |
| stdio | `npx tsx backend/src/mcp/stdio.ts` (compiled: `node backend/dist/mcp/stdio.js`) | Claude Desktop, Cursor/VS Code local spawn |

Auth is the studio session token everywhere: `Authorization: Bearer <token>`.
Find it in the studio: DevTools → Application → Local Storage → `modeldeck:token`.
For SSE clients that cannot set headers, `GET /api/mcp?token=<token>` works too.

## Quick start

1. Start the backend: `cd backend && npm run dev` (port 8787).
2. Sign in to the studio once (`http://127.0.0.1:5173`) and copy `modeldeck:token`.
3. Pick a config below, paste the token, restart the IDE.

### Cursor — `.cursor/mcp.json` (already in the repo)

```json
{
  "mcpServers": {
    "modeldeck-stdio": {
      "command": "npx",
      "args": ["-y", "tsx", "<repo>/backend/src/mcp/stdio.ts"],
      "env": { "MODELDECK_URL": "http://127.0.0.1:8787", "MODELDECK_TOKEN": "<token>" }
    }
  }
}
```

### VS Code — `.vscode/mcp.json` (already in the repo)

Same servers under `"servers"`. Command Palette → `MCP: List Servers` to verify.

### Claude Desktop — `claude_desktop_config.example.json` (already in the repo)

Copy into `%APPDATA%\Claude\claude_desktop_config.json` (Windows) or
`~/Library/Application Support/Claude/claude_desktop_config.json` (macOS),
paste the token, restart Claude Desktop.

### Generic HTTP (any assistant)

```json
{ "mcpServers": { "modeldeck": {
  "type": "http",
  "url": "http://127.0.0.1:8787/api/mcp",
  "headers": { "Authorization": "Bearer <token>" }
} } }
```

## Surface

36 tools, 6 resources, 4 prompts. `GET /api/mcp/capabilities` lists them live;
the studio's **MCP & CLI** page renders the same list with copy buttons.

**Catalogue & pricing:** `list_models`, `get_model`, `estimate_cost`
**Generation:** `generate`, `generate_image`, `generate_video`, `upscale`,
`job_status` (polls the provider), `list_jobs`, `library`, `credit_balance`
**Characters:** `list_characters` (+ legacy alias `list_avatars`), `get_character`,
`create_character`, `update_character`, `delete_character`
**Templates:** `list_templates`, `claim_template`
**Canvases:** `list_canvases`, `get_canvas`, `create_canvas`, `update_canvas`,
`run_canvas_node`, `get_canvas_node`
**Workflows:** `list_workflows`, `create_workflow`, `run_workflow`, `delete_workflow`
**Agent (plan → approve → run):** `agent_plan`, `agent_job_status`, `agent_approve`,
`list_agent_chats`, `list_agent_skills`, `list_memories`, `save_memory`, `list_schedules`

Resources: `modeldeck://models/catalog`, `modeldeck://credits/balance`,
`modeldeck://library/assets`, `modeldeck://characters/list`,
`modeldeck://canvases/list`, `modeldeck://agent/skills`.

Prompts: `image_shoot`, `video_shot`, `character_scene`, `canvas_chain`.

## Try it from a terminal

```powershell
$T = "<token>"
# handshake
Invoke-RestMethod -Uri http://127.0.0.1:8787/api/mcp -Method Post `
  -Headers @{ Authorization = "Bearer $T" } -ContentType application/json `
  -Body '{"jsonrpc":"2.0","id":1,"method":"initialize"}'
# tools
Invoke-RestMethod -Uri http://127.0.0.1:8787/api/mcp -Method Post `
  -Headers @{ Authorization = "Bearer $T" } -ContentType application/json `
  -Body '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
# generate
Invoke-RestMethod -Uri http://127.0.0.1:8787/api/mcp -Method Post `
  -Headers @{ Authorization = "Bearer $T" } -ContentType application/json `
  -Body '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"generate","arguments":{"modelKey":"flux-2-max","prompt":"a lighthouse at dusk"}}}'
```

## Notes

- `generate*` returns a job id immediately; poll `job_status` — the server
  polls the provider on every status read, so the IDE never waits on a socket.
- Generation needs the one-time age attestation from the studio
  (the API returns a plain-English error otherwise).
- The old 5-tool surface (`list_models`, `list_avatars`, `generate`,
  `job_status`, `credit_balance`) still works — it now runs on the same
  executor as everything else.
- `npm run mcp` in `backend/` starts the stdio bridge (needs `MODELDECK_TOKEN`).
