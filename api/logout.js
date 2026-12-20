import { sessionCookie, json } from "../lib/session.js";

export async function POST(request) {
  return json({ ok: true }, 200, { "set-cookie": sessionCookie("", request, 0) });
}
