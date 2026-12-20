// Progress storage in a private (secret) GitHub Gist. The token never reaches the browser.
//   GITHUB_TOKEN  a token that can read and write gists (classic: "gist" scope; fine-grained: Gists read & write)
//   GIST_ID       optional; when unset, the gist named FILE is found in the token owner's gists or created.
// Every write is a new gist revision, so GitHub keeps the full history of your progress.

export const FILE = "powerbi-academy-progress.json";
const API = "https://api.github.com";
let cachedId = null;

export function gistConfigured(env = process.env) {
  return Boolean(env.GITHUB_TOKEN);
}

async function gh(path, init = {}, env = process.env, fetchImpl = fetch) {
  const r = await fetchImpl(`${API}${path}`, {
    ...init,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      "x-github-api-version": "2022-11-28",
      "user-agent": "powerbi-academy",
      ...(init.body ? { "content-type": "application/json" } : {}),
    },
  });
  if (!r.ok) {
    const text = await r.text().catch(() => "");
    const err = new Error(`GitHub API ${r.status}${r.status === 401 ? " (check GITHUB_TOKEN)" : r.status === 404 ? " (gist not found, or the token cannot access gists)" : ""}`);
    err.status = r.status;
    err.detail = text.slice(0, 300);
    throw err;
  }
  return r.status === 204 ? null : r.json();
}

async function findGistId(env, fetchImpl) {
  if (env.GIST_ID) return env.GIST_ID;
  if (cachedId) return cachedId;
  for (let page = 1; page <= 10; page++) {
    const list = await gh(`/gists?per_page=100&page=${page}`, {}, env, fetchImpl);
    const hit = list.find((g) => g.files && g.files[FILE]);
    if (hit) return (cachedId = hit.id);
    if (list.length < 100) break;
  }
  return null;
}

export async function readProgress(env = process.env, fetchImpl = fetch) {
  const id = await findGistId(env, fetchImpl);
  if (!id) return { id: null, state: null };
  const g = await gh(`/gists/${encodeURIComponent(id)}`, {}, env, fetchImpl);
  const f = g.files && g.files[FILE];
  if (!f) return { id, state: null };
  let content = f.content;
  if (f.truncated && f.raw_url) content = await (await fetchImpl(f.raw_url)).text();
  try {
    return { id, state: JSON.parse(content) };
  } catch {
    return { id, state: null };
  }
}

export async function writeProgress(state, id, env = process.env, fetchImpl = fetch) {
  const files = { [FILE]: { content: JSON.stringify(state, null, 1) } };
  if (id) {
    await gh(`/gists/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ files }) }, env, fetchImpl);
    return id;
  }
  const g = await gh("/gists", { method: "POST", body: JSON.stringify({ description: "Power BI Academy progress (written by the app)", public: false, files }) }, env, fetchImpl);
  cachedId = g.id;
  return g.id;
}

export function _resetCache() { cachedId = null; }
