// Local server that behaves like the Vercel deployment: runs middleware.js, routes /api/<name> to the
// web-handler exports in api/<name>.js, and serves public/ as static files.
// Usage: create .env.local (see .env.example), then `npm run dev` and open http://localhost:3000.

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { join, extname, normalize, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const pub = join(root, "public");

// Load .env.local (KEY=VALUE lines) without printing it.
const envFile = join(root, ".env.local");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".md": "text/markdown; charset=utf-8", ".json": "application/json", ".png": "image/png" };
const { headers: rules } = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));
const { default: middleware } = await import(pathToFileURL(join(root, "middleware.js")).href);
const port = Number(process.env.PORT || 3000);

async function toRequest(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  return new Request(`http://${req.headers.host || `localhost:${port}`}${req.url}`, {
    method: req.method,
    headers: Object.entries(req.headers).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]])),
    body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
  });
}

async function send(res, response) {
  res.statusCode = response.status;
  for (const { key, value } of rules[0].headers) res.setHeader(key, value); // the same security headers as on Vercel
  response.headers.forEach((v, k) => { if (!k.startsWith("x-middleware")) res.setHeader(k, v); });
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function serveStatic(pathname) {
  let p = decodeURIComponent(pathname);
  if (p.endsWith("/")) p += "index.html";
  const file = normalize(join(pub, p));
  if (!file.startsWith(pub + sep)) return new Response("Not found", { status: 404 });
  try {
    if (!(await stat(file)).isFile()) throw new Error("not a file");
    return new Response(await readFile(file), { headers: { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-cache" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

createServer(async (req, res) => {
  try {
    const request = await toRequest(req);
    const url = new URL(request.url);
    const mw = await middleware(request.clone());
    if (mw && !mw.headers.get("x-middleware-next")) return send(res, mw);
    const api = url.pathname.match(/^\/api\/([\w-]+)$/);
    if (api) {
      const file = join(root, "api", `${api[1]}.js`);
      if (!existsSync(file)) return send(res, new Response("Not found", { status: 404 }));
      const mod = await import(pathToFileURL(file).href);
      const handler = mod[request.method];
      if (!handler) return send(res, new Response("Method not allowed", { status: 405 }));
      return send(res, await handler(request));
    }
    return send(res, await serveStatic(url.pathname));
  } catch (e) {
    console.error(e);
    res.statusCode = 500;
    res.end("Server error");
  }
}).listen(port, () => console.log(`Power BI Academy on http://localhost:${port}`));
