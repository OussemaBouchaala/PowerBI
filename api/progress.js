// Saved progress. A save is merged with what is stored, so two devices never overwrite each other.
import { getUser, json, withJson } from "../lib/session.js";
import { gistConfigured, readProgress, writeProgress } from "../lib/gist.js";
import { merge, normalize, emptyState } from "../public/js/merge.js";

const notConfigured = () => json({ error: "Gist sync is not configured (set GITHUB_TOKEN)." }, 503);

export async function GET(request) {
  if (!(await getUser(request))) return json({ error: "Sign in first." }, 401);
  if (!gistConfigured()) return notConfigured();
  try {
    const { state } = await readProgress();
    return json({ state: state ? normalize(state) : emptyState() });
  } catch (e) {
    return json({ error: e.message }, 502);
  }
}

export const PUT = (request) => withJson(request, 1024 * 1024, async (body) => {
  if (!gistConfigured()) return notConfigured();
  let incoming;
  try { incoming = normalize(body.state); } catch (e) { return json({ error: `Invalid progress data: ${e.message}` }, 400); }
  try {
    const { id, state } = await readProgress();
    const merged = state ? merge(state, incoming) : incoming;
    // Nothing new, nothing written: the gist's history then only records real progress.
    if (!state || JSON.stringify(normalize(state)) !== JSON.stringify(merged)) await writeProgress(merged, id);
    return json({ state: merged });
  } catch (e) {
    return json({ error: e.message }, 502);
  }
});
