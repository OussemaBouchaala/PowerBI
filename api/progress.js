import { getUser, json, isSameOriginJson } from "../lib/session.js";
import { gistConfigured, readProgress, writeProgress } from "../lib/gist.js";
import { merge, normalize, emptyState } from "../public/js/merge.js";

const MAX_BYTES = 512 * 1024;

export async function GET(request) {
  if (!(await getUser(request))) return json({ error: "Sign in first." }, 401);
  if (!gistConfigured()) return json({ error: "Gist sync is not configured (set GITHUB_TOKEN)." }, 503);
  try {
    const { state } = await readProgress();
    return json({ state: state ? normalize(state) : emptyState() });
  } catch (e) {
    return json({ error: e.message }, 502);
  }
}

// The server merges the incoming state with the stored one, so two devices never overwrite each other.
export async function PUT(request) {
  if (!(await getUser(request))) return json({ error: "Sign in first." }, 401);
  if (!gistConfigured()) return json({ error: "Gist sync is not configured (set GITHUB_TOKEN)." }, 503);
  if (!isSameOriginJson(request)) return json({ error: "Bad request." }, 400);
  const text = await request.text();
  if (text.length > MAX_BYTES) return json({ error: "Progress data is too large." }, 413);
  let incoming;
  try {
    const body = JSON.parse(text);
    incoming = normalize(body.state);
  } catch (e) {
    return json({ error: `Invalid progress data: ${e.message}` }, 400);
  }
  try {
    const { id, state } = await readProgress();
    const merged = state ? merge(state, incoming) : incoming;
    // Skip the write when nothing changed, so the gist history only records real progress.
    if (!state || JSON.stringify(normalize(state)) !== JSON.stringify(merged)) await writeProgress(merged, id);
    return json({ state: merged });
  } catch (e) {
    return json({ error: e.message }, 502);
  }
}
