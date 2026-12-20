import { getUser, json } from "../lib/session.js";
import { gistConfigured } from "../lib/gist.js";

export async function GET(request) {
  const user = await getUser(request);
  if (!user) return json({ error: "Sign in first." }, 401);
  return json({ user: user.user, sync: gistConfigured(), ai: Boolean(process.env.ANTHROPIC_API_KEY) });
}
