import { authConfigured, createSession, envValue, safeEqual, sessionCookie, json, isSameOriginJson } from "../lib/session.js";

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

  const body = await request.json().catch(() => null);
  const text = (x) => (typeof x === "string" ? x.slice(0, 200) : "");
  // The username ignores case and surrounding spaces (phones capitalise the first letter); the password does not.
  const okUser = await safeEqual(text(body?.username).trim().toLowerCase(), envValue("APP_USERNAME").toLowerCase());
  const okPass = await safeEqual(text(body?.password), envValue("APP_PASSWORD"));
  if (!(okUser && okPass)) {
    rec.n++;
    attempts.set(ip, rec);
    await new Promise((r) => setTimeout(r, 400));
    return json({ error: "Wrong username or password." }, 401);
  }
  attempts.delete(ip);
  const token = await createSession(envValue("APP_USERNAME"));
  return json({ ok: true }, 200, { "set-cookie": sessionCookie(token, request) });
}
