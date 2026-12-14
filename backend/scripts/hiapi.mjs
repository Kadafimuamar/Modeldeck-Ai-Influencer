#!/usr/bin/env node
/**
 * Generate one image through HiAPI (/v1/tasks) and save it locally.
 *
 *   node scripts/hiapi.mjs --model z-image/text-to-image --prompt "..." --out ava.png
 *
 * The key is read from HIAPI_KEY, or from backend/.env (which is gitignored).
 * Nothing about the request is model-specific: `input` is whatever the model's
 * page documents, passed through --input as JSON.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "https://api.hiapi.sh";
const POLL_MS = 3000;
const TIMEOUT_MS = 5 * 60_000;

const readDotEnv = (path) => {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match || line.trim().startsWith("#")) continue;
    out[match[1]] = match[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
};

const apiKey = () => {
  if (process.env.HIAPI_KEY) return process.env.HIAPI_KEY;
  const file = resolve(dirname(fileURLToPath(import.meta.url)), "..", ".env");
  return readDotEnv(file).HIAPI_KEY ?? "";
};

const args = process.argv.slice(2);
const flag = (name, fallback = undefined) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? fallback : args[at + 1];
};

const model = flag("model");
const prompt = flag("prompt");
const out = flag("out", "out.png");
// PowerShell mangles inline JSON on the command line, so the common optional
// fields get their own flags. --input stays for anything else.
const extraInput = {
  ...JSON.parse(flag("input", "{}")),
  ...(flag("aspect") ? { aspect_ratio: flag("aspect") } : {}),
  ...(flag("resolution") ? { resolution: flag("resolution") } : {}),
};

if (!model || !prompt) {
  console.error('usage: node scripts/hiapi.mjs --model <id> --prompt "<text>" [--out file.png] [--input \'{"aspect_ratio":"3:4"}\']');
  process.exit(1);
}

const key = apiKey();
if (!key) {
  console.error("HIAPI_KEY is not set. Add it to backend/.env as HIAPI_KEY=... or export it.");
  process.exit(1);
}

const api = async (path, init = {}) => {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  const body = text.length > 0 ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${JSON.stringify(body).slice(0, 400)}`);
  }
  return body;
};

/** Find the first image URL anywhere in the task payload. */
const findImageUrl = (node) => {
  if (typeof node === "string") {
    return /^https?:\/\/\S+\.(png|jpe?g|webp)(\?\S*)?$/i.test(node) ? node : null;
  }
  if (Array.isArray(node)) {
    for (const entry of node) {
      const hit = findImageUrl(entry);
      if (hit) return hit;
    }
    return null;
  }
  if (node && typeof node === "object") {
    for (const value of Object.values(node)) {
      const hit = findImageUrl(value);
      if (hit) return hit;
    }
  }
  return null;
};

const main = async () => {
  const submit = async (input) =>
    api("/v1/tasks", { method: "POST", body: JSON.stringify({ model, input }) });

  let created;
  try {
    created = await submit({ prompt, ...extraInput });
  } catch (cause) {
    // Models disagree on optional fields (`aspect_ratio` vs `size` vs
    // `resolution`). A rejected optional field should not fail the run: drop
    // the extras and let the model use its defaults.
    const message = cause instanceof Error ? cause.message : String(cause);
    if (!/HTTP 400/.test(message) || Object.keys(extraInput).length === 0) throw cause;
    console.log(`  note: rejected extras (${message.slice(0, 160)})`);
    console.log("  retrying with prompt only");
    created = await submit({ prompt });
  }

  const taskId = created?.data?.taskId;
  if (!taskId) throw new Error(`No taskId in response: ${JSON.stringify(created)}`);
  console.log(`task ${taskId} (${model})`);

  const started = Date.now();
  let last = "";
  while (Date.now() - started < TIMEOUT_MS) {
    await new Promise((r) => setTimeout(r, POLL_MS));
    const task = await api(`/v1/tasks/${taskId}`);
    const data = task?.data ?? {};
    const status = data.status ?? "?";
    if (status !== last) {
      console.log(`  ${status}`);
      last = status;
    }
    if (status === "fail") {
      throw new Error(`Task failed: ${JSON.stringify(data.error ?? data).slice(0, 400)}`);
    }
    if (status === "success") {
      // Keep the prompt and payload beside the image. The API reply carries
      // no input echo, so without this the prompt lives only in shell
      // history — unrecoverable once the session scrolls.
      mkdirSync(dirname(resolve(out)), { recursive: true });
      const payloadPath = resolve(out).replace(/\.[^.\\/]+$/, "") + ".json";
      writeFileSync(
        payloadPath,
        JSON.stringify({ model, prompt, input: extraInput, ...data }, null, 2),
      );
      writeFileSync(resolve(out).replace(/\.[^.\\/]+$/, "") + ".prompt.txt", prompt + "\n");
      const url = findImageUrl(data);
      if (!url) {
        console.log("No image URL found. Raw payload:");
        console.log(JSON.stringify(data, null, 2));
        return;
      }
      const bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
      mkdirSync(dirname(resolve(out)), { recursive: true });
      writeFileSync(resolve(out), bytes);
      console.log(`saved ${out} (${(bytes.length / 1024).toFixed(0)} KB)`);
      console.log(`source ${url}`);
      const ext = extname(url.split("?")[0]) || ".png";
      if (ext !== extname(out)) console.log(`note: server returned ${ext}`);
      return;
    }
  }
  throw new Error(`Timed out after ${TIMEOUT_MS / 1000}s`);
};

main().catch((cause) => {
  console.error(cause instanceof Error ? cause.message : cause);
  process.exit(1);
});
