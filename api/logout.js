import { isSameOriginJson, json, sessionCookie } from "../lib/session.js";

export async function POST(request) {
  if (!isSameOriginJson(request)) return json({ error: "Bad request." }, 400);
  return json({ ok: true }, 200, { "set-cookie": sessionCookie("", request, 0) });
}
