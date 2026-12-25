// Who is signed in, and what the server offers: gist sync, and the AI providers (siteKey: no key of your own needed).
import { getUser, json } from "../lib/session.js";
import { gistConfigured } from "../lib/gist.js";
import { PROVIDERS } from "../lib/ai.js";

export async function GET(request) {
  const user = await getUser(request);
  if (!user) return json({ error: "Sign in first." }, 401);
  const providers = Object.entries(PROVIDERS).map(([id, { label, keyUrl, envKey }]) => ({ id, label, keyUrl, siteKey: Boolean(process.env[envKey]) }));
  return json({ user: user.user, sync: gistConfigured(), ai: { providers } });
}
