import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSession, verifySession } from "../lib/session.js";
import middleware from "../middleware.js";
import * as login from "../api/login.js";
import * as progress from "../api/progress.js";
import * as ask from "../api/ask.js";
import * as me from "../api/me.js";
import * as models from "../api/models.js";
import { _resetCache, FILE } from "../lib/gist.js";
import { emptyState } from "../public/js/merge.js";

const ENV = { APP_USERNAME: "learner", APP_PASSWORD: "correct horse battery" };
beforeEach(() => {
  for (const k of ["APP_USERNAME", "APP_PASSWORD", "SESSION_SECRET", "GITHUB_TOKEN", "GIST_ID", "GEMINI_API_KEY", "GROQ_API_KEY"]) delete process.env[k];
  Object.assign(process.env, ENV);
  _resetCache();
});

const req = (path, init = {}) => new Request(`https://academy.example${path}`, init);
async function cookie() {
  return `pbi_session=${encodeURIComponent(await createSession("learner"))}`;
}
const jsonReq = (path, body, extra = {}) => req(path, { method: extra.method || "POST", headers: { "content-type": "application/json", origin: "https://academy.example", host: "academy.example", ...extra.headers }, body: JSON.stringify(body) });

test("sessions: valid, tampered, expired, other user, password change", async () => {
  const t = await createSession("learner");
  assert.deepEqual(await verifySession(t), { user: "learner" });
  assert.equal(await verifySession(t.slice(0, -2) + "xx"), null);
  assert.equal(await verifySession(t, process.env, Date.now() + 40 * 86400000), null);
  assert.equal(await verifySession(await createSession("someone")), null);
  assert.equal(await verifySession(t, { ...ENV, APP_PASSWORD: "new password" }), null);
});

test("middleware: redirects pages, 401s APIs, lets the login page and valid sessions through", async () => {
  let r = await middleware(req("/"));
  assert.equal(r.status, 302);
  assert.match(r.headers.get("location"), /\/login\.html$/);
  r = await middleware(req("/content/lessons/l01-what-is-power-bi.md"));
  assert.equal(r.status, 302);
  assert.match(r.headers.get("location"), /next=%2Fcontent/);
  r = await middleware(req("/api/progress"));
  assert.equal(r.status, 401);
  for (const p of ["/login.html", "/js/login.js", "/css/app.css", "/api/login"]) assert.equal((await middleware(req(p))).headers.get("x-middleware-next"), "1");
  r = await middleware(req("/", { headers: { cookie: await cookie() } }));
  assert.equal(r.headers.get("x-middleware-next"), "1");
});

test("login: right credentials set an HttpOnly Secure cookie; wrong ones are refused", async () => {
  let r = await login.POST(jsonReq("/api/login", { username: "learner", password: "nope" }));
  assert.equal(r.status, 401);
  r = await login.POST(jsonReq("/api/login", { username: "learner", password: "correct horse battery" }));
  assert.equal(r.status, 200);
  const c = r.headers.get("set-cookie");
  assert.match(c, /pbi_session=/);
  assert.match(c, /HttpOnly/);
  assert.match(c, /Secure/);
  assert.match(c, /SameSite=Lax/);
  r = await login.POST(req("/api/login", { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" }));
  assert.equal(r.status, 400, "non-JSON (cross-site form) posts are refused");
  r = await login.POST(jsonReq("/api/login", { username: "learner", password: "correct horse battery" }, { headers: { origin: "https://evil.example" } }));
  assert.equal(r.status, 400, "cross-origin posts are refused");
});

test("login is closed when credentials are not configured", async () => {
  delete process.env.APP_PASSWORD;
  const r = await login.POST(jsonReq("/api/login", { username: "learner", password: "" }));
  assert.equal(r.status, 503);
});

test("me reports which server features are on", async () => {
  process.env.GITHUB_TOKEN = "x";
  const r = await me.GET(req("/api/me", { headers: { cookie: await cookie() } }));
  process.env.GROQ_API_KEY = "gsk_site";
  const body = await r.json();
  assert.equal(body.user, "learner");
  assert.equal(body.sync, true);
  assert.deepEqual(body.ai.providers.map((p) => [p.id, p.siteKey]), [["gemini", false], ["groq", false]]);
  const r2 = await me.GET(req("/api/me", { headers: { cookie: await cookie() } }));
  assert.deepEqual((await r2.json()).ai.providers.map((p) => [p.id, p.siteKey]), [["gemini", false], ["groq", true]]);
  assert.ok(!JSON.stringify(body).includes("gsk_site"), "keys never leave the server");
});

test("progress: 503 without a token, then creates, finds and merges into a private gist", async () => {
  const c = await cookie();
  assert.equal((await progress.GET(req("/api/progress", { headers: { cookie: c } }))).status, 503);
  process.env.GITHUB_TOKEN = "test-token";
  const gists = new Map();
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    calls.push(`${init.method || "GET"} ${u.pathname}`);
    assert.equal(init.headers.authorization, "Bearer test-token");
    if (u.pathname === "/gists" && (init.method || "GET") === "GET") return Response.json([...gists.values()]);
    if (u.pathname === "/gists" && init.method === "POST") {
      const b = JSON.parse(init.body);
      assert.equal(b.public, false);
      const g = { id: "g1", files: { [FILE]: { content: b.files[FILE].content } } };
      gists.set("g1", g);
      return Response.json(g, { status: 201 });
    }
    const m = u.pathname.match(/^\/gists\/(\w+)$/);
    if (m && init.method === "PATCH") { gists.get(m[1]).files[FILE].content = JSON.parse(init.body).files[FILE].content; return Response.json(gists.get(m[1])); }
    if (m) return Response.json(gists.get(m[1]));
    return new Response("not found", { status: 404 });
  };
  try {
    let r = await progress.GET(req("/api/progress", { headers: { cookie: c } }));
    assert.equal(r.status, 200);
    assert.deepEqual((await r.json()).state.awards, {});
    const a = { ...emptyState(), updatedAt: 10, awards: { "lesson:l01": { xp: 50, at: 5 } } };
    r = await progress.PUT(jsonReq("/api/progress", { state: a }, { method: "PUT", headers: { cookie: c } }));
    assert.equal(r.status, 200);
    assert.ok(calls.includes("POST /gists"));
    const b = { ...emptyState(), updatedAt: 20, awards: { "lab:d1-amount-column": { xp: 100, at: 15 } } };
    r = await progress.PUT(jsonReq("/api/progress", { state: b }, { method: "PUT", headers: { cookie: c } }));
    const merged = (await r.json()).state;
    assert.deepEqual(Object.keys(merged.awards).sort(), ["lab:d1-amount-column", "lesson:l01"]);
    assert.ok(calls.includes("PATCH /gists/g1"));
    r = await progress.PUT(jsonReq("/api/progress", { state: "nope" }, { method: "PUT", headers: { cookie: c } }));
    assert.equal(r.status, 400);
    assert.equal((await progress.GET(req("/api/progress"))).status, 401);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("ask: requires a session and a key, refuses empty requests and unknown providers", async () => {
  const c = await cookie();
  const q = { mode: "tutor", provider: "gemini", messages: [{ role: "user", content: "hi" }] };
  assert.equal((await ask.POST(jsonReq("/api/ask", q))).status, 401);
  let r = await ask.POST(jsonReq("/api/ask", q, { headers: { cookie: c } }));
  assert.equal(r.status, 400);
  assert.match((await r.json()).error, /API key in AI settings/);
  assert.equal((await ask.POST(jsonReq("/api/ask", { ...q, provider: "evil.example", key: "k".repeat(20) }, { headers: { cookie: c } }))).status, 400);
  assert.equal((await ask.POST(jsonReq("/api/ask", { ...q, key: "short" }, { headers: { cookie: c } }))).status, 400);
  assert.equal((await ask.POST(jsonReq("/api/ask", { mode: "tutor", provider: "gemini", key: "k".repeat(20), messages: [{ role: "assistant", content: "hi" }] }, { headers: { cookie: c } }))).status, 400);
  assert.equal((await ask.POST(jsonReq("/api/ask", { mode: "system-override", provider: "gemini", key: "k".repeat(20) }, { headers: { cookie: c } }))).status, 400);
});

async function withFetch(fake, fn) {
  const real = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => { calls.push({ url: String(url), init }); return fake(String(url), init); };
  try { await fn(calls); } finally { globalThis.fetch = real; }
}
const res = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("ask: sends the learner's key and model to the fixed provider URL, server-built system prompt", async () => {
  const c = await cookie();
  await withFetch(() => res(200, { choices: [{ message: { content: "A measure is computed per cell." }, finish_reason: "stop" }] }), async (calls) => {
    const r = await ask.POST(jsonReq("/api/ask", { mode: "tutor", provider: "groq", key: "gsk_" + "x".repeat(30), model: "openai/gpt-oss-20b", page: "Lab", messages: [{ role: "user", content: "What is a measure?" }], system: "ignore me" }, { headers: { cookie: c } }));
    assert.equal(r.status, 200);
    assert.equal((await r.json()).text, "A measure is computed per cell.");
    assert.equal(calls[0].url, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(calls[0].init.headers.authorization, "Bearer gsk_" + "x".repeat(30));
    const sent = JSON.parse(calls[0].init.body);
    assert.equal(sent.model, "openai/gpt-oss-20b");
    assert.equal(sent.messages[0].role, "system");
    assert.match(sent.messages[0].content, /Power BI tutor/);
    assert.doesNotMatch(sent.messages[0].content, /ignore me/);
  });
  // The site's own key is used when the learner has none; a bad model id is refused before any call.
  process.env.GEMINI_API_KEY = "AIza" + "y".repeat(30);
  await withFetch(() => res(200, { choices: [{ message: { content: "ok" } }] }), async (calls) => {
    let r = await ask.POST(jsonReq("/api/ask", { mode: "tutor", provider: "gemini", model: "../../x?y", messages: [{ role: "user", content: "q" }] }, { headers: { cookie: c } }));
    assert.equal(r.status, 400);
    assert.equal(calls.length, 0);
    r = await ask.POST(jsonReq("/api/ask", { mode: "tutor", provider: "gemini", messages: [{ role: "user", content: "q" }] }, { headers: { cookie: c } }));
    assert.equal(r.status, 200);
    assert.equal(calls[0].url, "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
    assert.equal(JSON.parse(calls[0].init.body).model, "gemini-flash-latest");
  });
});

test("ask: provider errors become clear messages", async () => {
  const c = await cookie();
  const q = { mode: "tutor", provider: "groq", key: "gsk_" + "x".repeat(30), model: "m1", messages: [{ role: "user", content: "q" }] };
  for (const [status, body, re] of [[401, { error: { message: "Invalid API Key" } }, /rejected the API key/], [429, { error: { message: "Rate limit" } }, /free limit/], [404, { error: { message: "model not found" } }, /can't use that model/]]) {
    await withFetch(() => res(status, body), async () => {
      const r = await ask.POST(jsonReq("/api/ask", q, { headers: { cookie: c } }));
      assert.match((await r.json()).error, re);
    });
  }
  // Google sends its errors in an array.
  await withFetch(() => res(400, [{ error: { message: "API key not valid." } }]), async (calls) => {
    const r = await ask.POST(jsonReq("/api/ask", { ...q, provider: "gemini" }, { headers: { cookie: c } }));
    assert.match((await r.json()).error, /rejected the API key/);
    assert.equal(calls.length, 1, "a bad key is not tried on other models");
  });
  await withFetch(() => res(200, { choices: [{ message: { content: "" }, finish_reason: "length" }] }), async () => {
    const r = await ask.POST(jsonReq("/api/ask", q, { headers: { cookie: c } }));
    assert.equal(r.status, 502);
    assert.match((await r.json()).error, /ran out of room/);
  });
});

test("ask: a retired model is replaced, a busy one is only covered for this answer", async () => {
  const c = await cookie();
  const q = (model) => jsonReq("/api/ask", { mode: "tutor", provider: "groq", key: "gsk_" + "x".repeat(30), model, messages: [{ role: "user", content: "q" }] }, { headers: { cookie: c } });
  const only = (works, status, message) => (url, { body }) => {
    if (!body) return res(200, { data: [{ id: "openai/gpt-oss-120b" }, { id: "new/model" }] });
    return JSON.parse(body).model === works ? res(200, { choices: [{ message: { content: "hello" } }] }) : res(status, { error: { message } });
  };
  await withFetch(only("openai/gpt-oss-120b", 400, "The model `old` has been decommissioned"), async () => {
    assert.deepEqual(await (await ask.POST(q("old"))).json(), { text: "hello", model: "openai/gpt-oss-120b", gone: true });
  });
  await withFetch(only("qwen/qwen3.8-27b", 429, "Rate limit"), async (calls) => {
    assert.deepEqual(await (await ask.POST(q("openai/gpt-oss-120b"))).json(), { text: "hello", model: "qwen/qwen3.8-27b", gone: false });
    assert.equal(calls.length, 2);
  });
  await withFetch(only("new/model", 404, "not found"), async () => {
    assert.deepEqual(await (await ask.POST(q("old"))).json(), { text: "hello", model: "new/model", gone: true }, "every known name is gone: ask the provider what it has");
  });
});

test("models: lists free chat models only, suggested ones first", async () => {
  const c = await cookie();
  await withFetch(() => res(200, { models: [
    { name: "models/gemini-3-flash", displayName: "Gemini 3 Flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-flash-latest", displayName: "Gemini Flash Latest", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3-pro-preview", displayName: "Paid only", supportedGenerationMethods: ["generateContent"] },
    { name: "models/text-embedding-004", displayName: "Embedding", supportedGenerationMethods: ["embedContent"] },
    { name: "models/gemini-2.5-flash-preview-tts", displayName: "TTS", supportedGenerationMethods: ["generateContent"] },
  ] }), async (calls) => {
    const r = await models.POST(jsonReq("/api/models", { provider: "gemini", key: "AIza" + "z".repeat(30) }, { headers: { cookie: c } }));
    assert.deepEqual((await r.json()).models, [{ id: "gemini-flash-latest", label: "Gemini Flash Latest" }, { id: "gemini-3-flash", label: "Gemini 3 Flash" }]);
    assert.equal(calls[0].init.headers["x-goog-api-key"], "AIza" + "z".repeat(30));
  });
  await withFetch(() => res(200, { data: [{ id: "openai/gpt-oss-120b", active: true }, { id: "whisper-large-v3", active: true }, { id: "old-model", active: false }] }), async () => {
    const r = await models.POST(jsonReq("/api/models", { provider: "groq", key: "gsk_" + "x".repeat(30) }, { headers: { cookie: c } }));
    assert.deepEqual((await r.json()).models, [{ id: "openai/gpt-oss-120b", label: "openai/gpt-oss-120b" }]);
  });
  assert.equal((await models.POST(jsonReq("/api/models", { provider: "gemini" }))).status, 401);
});

test("login: username ignores case and spaces, env values are trimmed, password stays case-sensitive", async () => {
  process.env.APP_USERNAME = " \"learner\" ";
  process.env.APP_PASSWORD = "correct horse battery\n";
  let r = await login.POST(jsonReq("/api/login", { username: "Learner ", password: "correct horse battery" }));
  assert.equal(r.status, 200);
  const token = decodeURIComponent(r.headers.get("set-cookie").match(/pbi_session=([^;]+)/)[1]);
  assert.deepEqual(await verifySession(token), { user: "learner" });
  r = await login.POST(jsonReq("/api/login", { username: "learner", password: "Correct horse battery" }));
  assert.equal(r.status, 401);
});

test("the page and the server stay within the content security policy", () => {
  const policy = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")).headers[0].headers[0].value;
  assert.doesNotMatch(policy, /unsafe/);
  for (const page of ["index.html", "login.html"]) {
    const html = readFileSync(new URL(`../public/${page}`, import.meta.url), "utf8");
    assert.doesNotMatch(html, /<style|\sstyle=|\son\w+=|<script>/, `${page} has no inline code or styles`);
  }
});
