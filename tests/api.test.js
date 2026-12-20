import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createSession, verifySession } from "../lib/session.js";
import middleware from "../middleware.js";
import * as login from "../api/login.js";
import * as progress from "../api/progress.js";
import * as ask from "../api/ask.js";
import * as me from "../api/me.js";
import { _resetCache, FILE } from "../lib/gist.js";
import { merge, emptyState, streaks, dayKey } from "../public/js/merge.js";

const ENV = { APP_USERNAME: "learner", APP_PASSWORD: "correct horse battery" };
beforeEach(() => {
  for (const k of ["APP_USERNAME", "APP_PASSWORD", "SESSION_SECRET", "GITHUB_TOKEN", "GIST_ID", "ANTHROPIC_API_KEY"]) delete process.env[k];
  Object.assign(process.env, ENV);
  _resetCache();
});

const req = (path, init = {}) => new Request(`https://academy.example${path}`, init);
async function cookie() {
  return `pbi_session=${encodeURIComponent(await createSession("learner"))}`;
}
const jsonReq = (path, body, extra = {}) => req(path, { method: init(extra).method || "POST", headers: { "content-type": "application/json", origin: "https://academy.example", host: "academy.example", ...extra.headers }, body: JSON.stringify(body) });
function init(x) { return x; }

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
  for (const p of ["/login.html", "/js/login.js", "/api/login"]) assert.equal((await middleware(req(p))).headers.get("x-middleware-next"), "1");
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
  assert.deepEqual(await r.json(), { user: "learner", sync: true, ai: false });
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

test("ask: requires a session and a key, refuses empty requests", async () => {
  const c = await cookie();
  assert.equal((await ask.POST(jsonReq("/api/ask", { mode: "tutor", messages: [] }))).status, 401);
  assert.equal((await ask.POST(jsonReq("/api/ask", { mode: "tutor", messages: [] }, { headers: { cookie: c } }))).status, 503);
  process.env.ANTHROPIC_API_KEY = "sk-test";
  assert.equal((await ask.POST(jsonReq("/api/ask", { mode: "tutor", messages: [{ role: "assistant", content: "hi" }] }, { headers: { cookie: c } }))).status, 400);
  assert.equal((await ask.POST(jsonReq("/api/ask", { mode: "system-override" }, { headers: { cookie: c } }))).status, 400);
});

test("merge: awards union, reset wins over stale devices, labs keep passed", () => {
  const a = { ...emptyState(), updatedAt: 100, awards: { x: { xp: 10, at: 50 } }, labs: { d1: { passed: true, at: 60 } } };
  const b = { ...emptyState(), updatedAt: 200, awards: { y: { xp: 20, at: 150 } }, labs: { d1: { passed: false, work: "new", at: 190 } } };
  const m = merge(a, b);
  assert.deepEqual(Object.keys(m.awards).sort(), ["x", "y"]);
  assert.equal(m.labs.d1.passed, true);
  assert.equal(m.labs.d1.work, "new");
  const reset = { ...emptyState(), resetAt: 300, updatedAt: 300 };
  const after = merge(m, reset);
  assert.deepEqual(after.awards, {});
  assert.equal(after.resetAt, 300);
  assert.throws(() => merge([], {}));
});

test("streaks use local days and survive an unfinished today", () => {
  const day = 86400000;
  const now = new Date(2026, 11, 20, 12).getTime();
  const s = { ...emptyState(), awards: { a: { xp: 1, at: now - day }, b: { xp: 1, at: now - 2 * day }, c: { xp: 1, at: now - 5 * day } } };
  const st = streaks(s, now);
  assert.equal(st.current, 2);
  assert.equal(st.best, 2);
  assert.equal(dayKey(new Date(2026, 0, 1, 0, 30).getTime()), "2026-01-01");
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
