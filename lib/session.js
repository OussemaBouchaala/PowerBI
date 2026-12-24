// Signed session cookies with Web Crypto (works in Vercel Routing Middleware, Vercel Functions and Node 18+).
//
// Credentials and secrets come from environment variables only:
//   APP_USERNAME, APP_PASSWORD   the login (required)
//   SESSION_SECRET               optional; when unset, the key is derived from the credentials, so changing
//                                the password signs everyone out.

export const COOKIE = "pbi_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

const enc = new TextEncoder();

function b64url(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(str) {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export function authConfigured(env = process.env) {
  return Boolean(env.APP_USERNAME && env.APP_PASSWORD);
}

/** A value from the settings, without the spaces or quotes it may have been pasted with. */
export function envValue(name, env = process.env) {
  return String(env[name] ?? "").trim().replace(/^(["'])(.*)\1$/, "$2");
}

async function key(env) {
  const material = env.SESSION_SECRET || `pbi-academy|${env.APP_USERNAME}|${env.APP_PASSWORD}`;
  const raw = await crypto.subtle.digest("SHA-256", enc.encode(material));
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function createSession(user, env = process.env, now = Date.now()) {
  const payload = b64url(enc.encode(JSON.stringify({ u: user, exp: Math.floor(now / 1000) + MAX_AGE })));
  const sig = await crypto.subtle.sign("HMAC", await key(env), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}

export async function verifySession(token, env = process.env, now = Date.now()) {
  if (!token || !authConfigured(env)) return null;
  const [payload, sig] = String(token).split(".");
  if (!payload || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await key(env), fromB64url(sig), enc.encode(payload));
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    if (!data || typeof data.exp !== "number" || data.exp * 1000 < now) return null;
    if (data.u !== envValue("APP_USERNAME", env)) return null;
    return { user: data.u };
  } catch {
    return null;
  }
}

export function readCookie(request, name = COOKIE) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export function sessionCookie(value, request, maxAge = MAX_AGE) {
  const secure = new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  return `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

export async function getUser(request, env = process.env) {
  return verifySession(readCookie(request), env);
}

// Compare two strings in constant time (with respect to their content) by hashing both first.
export async function safeEqual(a, b) {
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(String(a))),
    crypto.subtle.digest("SHA-256", enc.encode(String(b))),
  ]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

// Requests that change state must be same-origin JSON: a cross-site form or text/plain POST is refused.
export function isSameOriginJson(request) {
  const type = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true; // older browsers may omit it; the JSON type still forces a CORS preflight
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || new URL(request.url).host;
  return URL.canParse(origin) && new URL(origin).host === host;
}

/** Runs handler(body) for a signed-in, same-origin JSON request, and answers the refusals. */
export async function withJson(request, maxLength, handler) {
  if (!(await getUser(request))) return json({ error: "Sign in first." }, 401);
  if (!isSameOriginJson(request)) return json({ error: "Bad request." }, 400);
  const text = await request.text();
  if (text.length > maxLength) return json({ error: "That is too much data." }, 413);
  let body;
  try { body = JSON.parse(text); } catch { /* answered below */ }
  return body && typeof body === "object" ? handler(body) : json({ error: "Bad request." }, 400);
}
