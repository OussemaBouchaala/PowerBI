// Progress store: localStorage first (works offline), synced to a private GitHub Gist through /api/progress.

import { emptyState, normalize, merge, totalXp } from "./merge.js";

const KEY = "pbi-academy-progress";
let state = load();
const listeners = new Set();
let pushTimer = null;
let syncStatus = { mode: "local", text: "Saved in this browser", at: 0 };

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? normalize(JSON.parse(raw)) : emptyState();
  } catch {
    return emptyState();
  }
}

export function getState() { return state; }
export function getSyncStatus() { return syncStatus; }
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { listeners.forEach((fn) => fn(state)); }

function persist({ push = true } = {}) {
  localStorage.setItem(KEY, JSON.stringify(state));
  emit();
  if (push && syncStatus.mode !== "local") schedulePush();
}

// Apply a change. fn receives a draft (the state itself) and mutates it.
export function update(fn) {
  fn(state);
  state.updatedAt = Date.now();
  persist();
}

// Award XP once per key. Returns the XP gained (0 if already awarded).
export function award(key, xp) {
  if (state.awards[key]) return 0;
  update((s) => { s.awards[key] = { xp, at: Date.now() }; });
  toastXp(xp);
  return xp;
}

export function xp() { return totalXp(state); }

export function resetProgress() {
  const now = Date.now();
  state = { ...emptyState(), resetAt: now, updatedAt: now };
  persist();
}

export function importProgress(json) {
  const incoming = normalize(JSON.parse(json));
  state = merge(state, { ...incoming, updatedAt: Math.max(incoming.updatedAt, Date.now()) });
  persist();
}

// ------------------------------------------------------------------------------------------- sync

function setStatus(mode, text) {
  syncStatus = { mode, text, at: Date.now() };
  emit();
}

export async function startSync() {
  try {
    const r = await fetch("/api/progress", { headers: { accept: "application/json" }, credentials: "same-origin" });
    if (r.status === 503) { setStatus("local", "Saved in this browser (Gist sync is not configured on the server)"); return; }
    if (r.status === 401) { location.href = "/login.html"; return; }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const body = await r.json();
    const merged = merge(state, body.state || emptyState());
    const changed = JSON.stringify(merged) !== JSON.stringify(normalize(body.state || emptyState()));
    state = merged;
    setStatus("gist", "Synced to your GitHub Gist");
    persist({ push: false });
    if (changed) await pushNow();
  } catch (e) {
    setStatus("error", `Sync failed (${e.message}). Progress is kept in this browser and will sync later.`);
  }
}

function schedulePush() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(pushNow, 3000);
}

export async function pushNow({ keepalive = false } = {}) {
  clearTimeout(pushTimer);
  if (syncStatus.mode === "local") return;
  try {
    const r = await fetch("/api/progress", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ state }),
      keepalive,
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    if (!keepalive) {
      const body = await r.json();
      state = merge(state, body.state);
      localStorage.setItem(KEY, JSON.stringify(state));
      setStatus("gist", "Synced to your GitHub Gist");
    }
  } catch (e) {
    setStatus("error", `Sync failed (${e.message}). Will retry on the next change.`);
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && pushTimer) pushNow({ keepalive: true });
  });
  // Another tab changed progress: reload it so tabs don't overwrite each other.
  window.addEventListener("storage", (e) => {
    if (e.key === KEY && e.newValue) {
      try { state = merge(state, JSON.parse(e.newValue)); emit(); } catch { /* ignore */ }
    }
  });
}

// ------------------------------------------------------------------------------------------ toast

let toastEl = null;
export function toast(text) {
  if (typeof document === "undefined") return;
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.className = "toast";
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = text;
  toastEl.classList.add("show");
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove("show"), 2200);
}
function toastXp(xp) { if (xp > 0) toast(`+${xp} XP`); }
