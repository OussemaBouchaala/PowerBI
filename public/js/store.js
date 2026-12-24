// What the browser keeps: the learner's progress (localStorage first, then synced to a private GitHub gist through the
// server), who is signed in, and the AI tutor's settings.

import { emptyState, normalize, merge } from "./merge.js";
import { toast } from "./ui.js";

const PROGRESS = "pbi-academy-progress", AI = "pbi-ai-settings";
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window or full: the gist still has it */ } };

// ---- server
export const session = { me: null };
export async function api(path, body, { method = "POST", ...init } = {}) {
  const r = await fetch(`/api/${path}`, body === undefined ? init : { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body), ...init });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || `The server answered HTTP ${r.status}.`), { status: r.status });
  return data;
}

// ---- progress
let state = emptyState(), pushing = 0;
try { state = normalize(read(PROGRESS)); } catch { /* nothing saved here yet */ }
export let sync = { mode: "local", text: "Saved in this browser only." };
const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
export const getState = () => state;
function changed(next = state) { state = next; write(PROGRESS, state); listeners.forEach((fn) => fn(state)); }
const setSync = (mode, text) => { sync = { mode, text }; changed(); };

/** Applies fn to the state, saves it, and sends it to the gist a few seconds later. */
export function update(fn) {
  fn(state);
  state.updatedAt = Date.now();
  changed();
  if (sync.mode !== "local") { clearTimeout(pushing); pushing = setTimeout(push, 3000); }
}
/** Gives XP once per key. */
export function award(key, xp) {
  if (state.awards[key]) return;
  update((s) => { s.awards[key] = { xp, at: Date.now() }; });
  toast(`+${xp} XP`);
}
export function reset() { const now = Date.now(); state = { ...emptyState(), resetAt: now }; update(() => {}); }
export function importProgress(json) { state = merge(state, { ...normalize(JSON.parse(json)), updatedAt: Date.now() }); update(() => {}); }

const failed = (e) => setSync("error", e.status === 401 ? "Your session ended. Reload the page to sign in again: your progress is kept in this browser." : `Not synced (${e.message}). Your progress is kept in this browser and will be sent again.`);
/** Loads the progress of the other devices, then sends back what they do not have. */
export async function startSync() {
  if (!session.me?.sync) return setSync("local", "Saved in this browser only: the server has no GitHub token for syncing.");
  try {
    const theirs = normalize((await api("progress")).state), merged = merge(state, theirs);
    state = merged;
    setSync("gist", "Synced to your private GitHub gist.");
    if (JSON.stringify(merged) !== JSON.stringify(theirs)) await push();
  } catch (e) { failed(e); }
}
export async function push({ leaving = false } = {}) {
  clearTimeout(pushing);
  pushing = 0;
  if (sync.mode === "local") return;
  const body = { state };
  try {
    const saved = await api("progress", body, { method: "PUT", keepalive: leaving && JSON.stringify(body).length < 60_000 }); // the limit of keepalive requests
    state = merge(state, saved.state);
    setSync("gist", "Synced to your private GitHub gist.");
  } catch (e) { failed(e); }
}
document.addEventListener("visibilitychange", () => { if (document.hidden && pushing) push({ leaving: true }); });
addEventListener("online", () => push());
addEventListener("storage", (e) => { if (e.key === PROGRESS && e.newValue) try { state = merge(state, JSON.parse(e.newValue)); listeners.forEach((fn) => fn(state)); } catch { /* not ours */ } }); // another tab

// ---- AI tutor settings: { provider, key, model }. The key stays in this browser; each question carries it to the server.
export const getAi = () => ({ provider: "gemini", key: "", model: "", ...read(AI) });
export const setAi = (settings) => (settings ? write(AI, settings) : localStorage.removeItem(AI));
export const aiReady = () => Boolean(getAi().key || session.me?.ai.providers.find((p) => p.id === getAi().provider)?.siteKey);
/** Asks the tutor. When the chosen model no longer exists, the one that answered replaces it. */
export async function ask(mode, fields) {
  const ai = getAi(), { text, model, gone } = await api("ask", { mode, ...ai, ...fields });
  if (gone) setAi({ ...ai, model });
  return text;
}

// ---- course texts
const texts = new Map();
export function loadText(path) {
  if (!texts.has(path)) texts.set(path, fetch(`/content/${path}.md`).then((r) => { if (!r.ok) throw new Error(`This page could not be loaded (HTTP ${r.status}).`); return r.text(); }).catch((e) => { texts.delete(path); throw e; }));
  return texts.get(path);
}
