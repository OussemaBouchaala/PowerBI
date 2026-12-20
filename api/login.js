import { authConfigured, createSession, safeEqual, sessionCookie, json, isSameOriginJson } from "../lib/session.js";

// Small in-memory throttle per instance: slows down guessing without any external store.
const attempts = new Map();
const WINDOW = 10 * 60 * 1000;
const LIMIT = 10;

// A value pasted into Vercel's settings with surrounding spaces or quotes ("fahmi") still works.
function envValue(name) {
  const v = String(process.env[name] ?? "").trim();
  return /^(["']).*\1$/.test(v) && v.length >= 2 ? v.slice(1, -1) : v;
}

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
  // Usernames ignore case and surrounding spaces (phones capitalise the first letter); spaces pasted around
  // the values in Vercel's settings are ignored too. The password itself stays case-sensitive.
  const okUser = await safeEqual(username.trim().toLowerCase(), envValue("APP_USERNAME").toLowerCase());
  const okPass = await safeEqual(password, envValue("APP_PASSWORD"));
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
