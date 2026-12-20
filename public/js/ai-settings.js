// The learner's AI tutor settings: provider, their own API key and the chosen model.
// Kept only in this browser's localStorage (never synced to the gist), and sent to this site's server, which passes
// the key on to the chosen provider for that one request.
const KEY = "pbi-ai-settings";

export function getAiSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { provider: typeof s.provider === "string" ? s.provider : "gemini", key: typeof s.key === "string" ? s.key : "", model: typeof s.model === "string" ? s.model : "" };
  } catch {
    return { provider: "gemini", key: "", model: "" };
  }
}

export function saveAiSettings(s) {
  localStorage.setItem(KEY, JSON.stringify({ provider: s.provider, key: s.key || "", model: s.model || "" }));
}

export function clearAiSettings() {
  localStorage.removeItem(KEY);
}

/** True when the tutor can answer: the learner saved a key, or the site has a key for that provider. */
export function aiReady(me) {
  if (!me || !me.ai) return false;
  const s = getAiSettings();
  const p = me.ai.providers.find((x) => x.id === s.provider);
  return Boolean(p && (s.key || p.siteKey));
}
