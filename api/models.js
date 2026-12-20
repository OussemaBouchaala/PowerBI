// Lists the chat models a provider offers for the given key (or the site's default key).
import { getUser, json, isSameOriginJson } from "../lib/session.js";
import { AiError, listModels, resolveKey } from "../lib/ai.js";

export async function POST(request) {
  if (!(await getUser(request))) return json({ error: "Sign in first." }, 401);
  if (!isSameOriginJson(request)) return json({ error: "Bad request." }, 400);
  let body;
  try { body = JSON.parse((await request.text()).slice(0, 4000)); } catch { return json({ error: "Bad request." }, 400); }
  try {
    const key = resolveKey(body.provider, body.key);
    return json({ models: await listModels(body.provider, key) });
  } catch (e) {
    if (e instanceof AiError) return json({ error: e.message }, e.status);
    throw e;
  }
}
