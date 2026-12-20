import { getUser, json } from "../lib/session.js";
import { gistConfigured } from "../lib/gist.js";
import { PROVIDERS, envProviders } from "../lib/ai.js";

export async function GET(request) {
  const user = await getUser(request);
  if (!user) return json({ error: "Sign in first." }, 401);
  const env = envProviders();
  const providers = Object.entries(PROVIDERS).map(([id, p]) => ({ id, label: p.label, keyUrl: p.keyUrl, defaultModel: p.defaultModel, siteKey: env[id] }));
  return json({ user: user.user, sync: gistConfigured(), ai: { providers } });
}
