// stdio smoke: initialize, tools/list, unauthenticated tools/call must error cleanly.
const { spawn } = require("node:child_process");
const path = require("node:path");
const child = spawn(process.execPath, [path.join(__dirname, "..", "dist", "mcp", "stdio.js")], {
  stdio: ["pipe", "pipe", "inherit"],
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
send({ jsonrpc: "2.0", id: 1, method: "initialize" });
send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
send({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "list_models", arguments: {} } });
setTimeout(() => {
  const init = lines.find((l) => l.id === 1);
  const tools = lines.find((l) => l.id === 2);
  const unauth = lines.find((l) => l.id === 3);
  console.log("init=" + (init && init.result && init.result.serverInfo && init.result.serverInfo.name));
  console.log("tools=" + (tools && tools.result && tools.result.tools && tools.result.tools.length));
  console.log("unauth-err=" + (unauth && unauth.error && unauth.error.message));
  child.kill();
  process.exit(0);
}, 4000);
