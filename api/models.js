// Lists the free chat models a provider offers for the given key (or the site's own key).
import { json, withJson } from "../lib/session.js";
import { AiError, listModels, resolveKey } from "../lib/ai.js";

export const POST = (request) => withJson(request, 4000, async ({ provider, key }) => {
  try {
    return json({ models: await listModels(provider, resolveKey(provider, key)) });
  } catch (e) {
    if (e instanceof AiError) return json({ error: e.message }, e.status);
    throw e;
  }
});
