import { authConfigured, createSession, safeEqual, sessionCookie, json, isSameOriginJson } from "../lib/session.js";

// Small in-memory throttle per instance: slows down guessing without any external store.
const attempts = new Map();
const WINDOW = 10 * 60 * 1000;
const LIMIT = 10;

export async function POST(request) {
  if (!authConfigured()) return json({ error: "Login is not configured on the server (set APP_USERNAME and APP_PASSWORD)." }, 503);
  if (!isSameOriginJson(request)) return json({ error: "Bad request." }, 400);
  const ip = (request.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  const now = Date.now();
  const rec = attempts.get(ip) || { n: 0, since: now };
  if (now - rec.since > WINDOW) { rec.n = 0; rec.since = now; }
  if (rec.n >= LIMIT) return json({ error: "Too many attempts. Wait a few minutes and try again." }, 429);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad request." }, 400); }
  const username = typeof body.username === "string" ? body.username.slice(0, 200) : "";
  const password = typeof body.password === "string" ? body.password.slice(0, 200) : "";
  const okUser = await safeEqual(username, process.env.APP_USERNAME);
  const okPass = await safeEqual(password, process.env.APP_PASSWORD);
  if (!(okUser && okPass)) {
    rec.n++;
    attempts.set(ip, rec);
    await new Promise((r) => setTimeout(r, 400));
    return json({ error: "Wrong username or password." }, 401);
  }
  attempts.delete(ip);
  const token = await createSession(process.env.APP_USERNAME);
  return json({ ok: true }, 200, { "set-cookie": sessionCookie(token, request) });
}
