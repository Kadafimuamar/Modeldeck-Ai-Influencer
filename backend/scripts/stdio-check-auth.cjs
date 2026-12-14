// Authenticated stdio check: uses MODELDECK_TOKEN + MODELDECK_URL from env.
const { spawn } = require("node:child_process");
const path = require("node:path");
const child = spawn(process.execPath, [path.join(__dirname, "..", "dist", "mcp", "stdio.js")], {
  stdio: ["pipe", "pipe", "inherit"],
  env: process.env,
});
const lines = [];
child.stdout.setEncoding("utf8");
let buf = "";
child.stdout.on("data", (c) => {
  buf += c;
  const parts = buf.split("\n");
  buf = parts.pop();
  for (const p of parts) {
    if (p.trim()) lines.push(JSON.parse(p));
  }
});
const send = (o) => child.stdin.write(JSON.stringify(o) + "\n");
send({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_models", arguments: {} } });
send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "credit_balance", arguments: {} } });
setTimeout(() => {
  for (const l of lines) {
    if (l.error) { console.log("id=" + l.id + " ERROR " + l.error.message); continue; }
    const text = l.result && l.result.content && l.result.content[0] && l.result.content[0].text;
    console.log("id=" + l.id + " ok bytes=" + (text ? text.length : 0));
  }
  child.kill();
  process.exit(0);
}, 8000);
