// AI providers for the tutor. Only these fixed hosts are ever called, so a learner-supplied key can't point the
// server anywhere else. Both providers have a free tier and speak the OpenAI chat-completions format.
//
// The key comes from the learner's own settings (kept in their browser and sent with each request), or from the
// site's environment (GEMINI_API_KEY / GROQ_API_KEY) as a default. The server never stores a learner's key.

export const PROVIDERS = {
  gemini: {
    label: "Google Gemini",
    chatUrl: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    envKey: "GEMINI_API_KEY",
    defaultModel: "gemini-2.5-flash",
    keyUrl: "https://aistudio.google.com/apikey",
  },
  groq: {
    label: "Groq",
    chatUrl: "https://api.groq.com/openai/v1/chat/completions",
    envKey: "GROQ_API_KEY",
    defaultModel: "llama-3.3-70b-versatile",
    keyUrl: "https://console.groq.com/keys",
  },
};

export const MODEL_RE = /^[A-Za-z0-9][\w.\-:\/]{0,99}$/;
const KEY_RE = /^[\x21-\x7e]{10,300}$/; // printable ASCII, no spaces
const MAX_TOKENS = 4096; // room for "thinking" models, whose reasoning counts against it
const TIMEOUT = 45_000;

export class AiError extends Error {
  constructor(message, status = 502) { super(message); this.status = status; }
}

export function provider(id) {
  return Object.hasOwn(PROVIDERS, id) ? PROVIDERS[id] : null;
}

/** Which providers have a key in the site's environment (the learner then doesn't need one). */
export function envProviders(env = process.env) {
  return Object.fromEntries(Object.entries(PROVIDERS).map(([id, p]) => [id, Boolean(env[p.envKey])]));
}

export function resolveKey(id, userKey, env = process.env) {
  const p = provider(id);
  if (!p) throw new AiError("Unknown AI provider.", 400);
  const k = typeof userKey === "string" ? userKey.trim() : "";
  if (k) {
    if (!KEY_RE.test(k)) throw new AiError("That API key doesn't look right.", 400);
    return k;
  }
  if (env[p.envKey]) return String(env[p.envKey]).trim();
  throw new AiError(`Add your ${p.label} API key in Settings to use the tutor.`, 400);
}

async function call(url, init) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch {
    throw new AiError("Couldn't reach the AI provider. Try again.", 502);
  } finally {
    clearTimeout(timer);
  }
}

async function failure(r, label) {
  const body = await r.json().catch(() => ({}));
  const raw = body && body.error;
  const detail = (Array.isArray(body) ? body[0]?.error?.message : null) || (raw && (raw.message || raw)) || "";
  const msg = typeof detail === "string" ? detail.slice(0, 200) : "";
  if (r.status === 401 || r.status === 403 || /api key/i.test(msg)) return new AiError(`${label} rejected the API key. Check it in Settings.`, 400);
  if (r.status === 429) return new AiError(`${label}'s free limit is reached for now. Wait a minute, or pick another model in Settings.`, 429);
  if (r.status === 404 || /model/i.test(msg)) return new AiError(`${label} can't use that model${msg ? `: ${msg}` : ""}. Pick another one in Settings.`, 400);
  return new AiError(`${label} failed (HTTP ${r.status})${msg ? `: ${msg}` : ""}.`, 502);
}

// Models that can't chat (embeddings, speech, images, safety filters, ...) are left out of the list.
const SKIP = /embed|tts|whisper|speech|audio|transcri|image|imagen|veo|vision-only|live|guard|aqa|learnlm|robotics|computer-use|native-audio|playai|orpheus|compound/i;

export async function listModels(id, key) {
  const p = provider(id);
  if (!p) throw new AiError("Unknown AI provider.", 400);
  if (id === "gemini") {
    const r = await call("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", { headers: { "x-goog-api-key": key } });
    if (!r.ok) throw await failure(r, p.label);
    const body = await r.json();
    return (body.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map((m) => ({ id: String(m.name || "").replace(/^models\//, ""), label: m.displayName || m.name }))
      .filter((m) => /gemini|gemma/i.test(m.id) && !SKIP.test(m.id) && MODEL_RE.test(m.id))
      .sort(byName);
  }
  const r = await call("https://api.groq.com/openai/v1/models", { headers: { authorization: `Bearer ${key}` } });
  if (!r.ok) throw await failure(r, p.label);
  const body = await r.json();
  return (body.data || [])
    .filter((m) => m.active !== false && !SKIP.test(m.id) && MODEL_RE.test(m.id))
    .map((m) => ({ id: m.id, label: m.id }))
    .sort(byName);
}

const byName = (a, b) => a.id.localeCompare(b.id);

/** messages: [{role: "user"|"assistant", content}] starting with a user turn. */
export async function chat(id, key, model, system, messages) {
  const p = provider(id);
  if (!p) throw new AiError("Unknown AI provider.", 400);
  const m = model || p.defaultModel;
  if (!MODEL_RE.test(m)) throw new AiError("Pick a model in Settings.", 400);
  const r = await call(p.chatUrl, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: m, max_tokens: MAX_TOKENS, temperature: 0.4, messages: [{ role: "system", content: system }, ...messages] }),
  });
  if (!r.ok) throw await failure(r, p.label);
  const body = await r.json();
  const choice = body.choices && body.choices[0];
  const text = choice && choice.message && typeof choice.message.content === "string" ? choice.message.content.trim() : "";
  if (!text) {
    if (choice && choice.finish_reason === "length") throw new AiError("The model ran out of room before answering. Try a shorter question or another model.", 502);
    throw new AiError("The model returned an empty answer. Try again or pick another model.", 502);
  }
  return text;
}
