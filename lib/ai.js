// The free AI providers of the tutor. Only these fixed hosts are ever called, so a learner's key cannot point the server
// anywhere else. Both speak the OpenAI chat-completions format.
//
// The key comes from the learner's settings (kept in their browser, sent with each request and never stored here), or
// from the site's environment as a default. Models come and go: `prefer` lists the ones to use, best first, and when a
// model is retired or busy the next one answers.

const bearer = (key) => ({ authorization: `Bearer ${key}` });
export const PROVIDERS = {
  gemini: {
    label: "Google Gemini", envKey: "GEMINI_API_KEY", keyUrl: "https://aistudio.google.com/apikey",
    prefer: ["gemini-flash-latest", "gemini-flash-lite-latest"], maxTokens: 8192,
    chatUrl: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    modelsUrl: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
    modelsHeaders: (key) => ({ "x-goog-api-key": key }),
    models: (body) => (body.models || []).filter((m) => m.supportedGenerationMethods?.includes("generateContent") && /gemini|gemma/.test(m.name))
      .map((m) => ({ id: m.name.replace(/^models\//, ""), label: m.displayName || m.name })),
  },
  groq: {
    label: "Groq", envKey: "GROQ_API_KEY", keyUrl: "https://console.groq.com/keys",
    prefer: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"], maxTokens: 4096,
    chatUrl: "https://api.groq.com/openai/v1/chat/completions",
    modelsUrl: "https://api.groq.com/openai/v1/models",
    modelsHeaders: bearer,
    models: (body) => (body.data || []).filter((m) => m.active !== false).map((m) => ({ id: m.id, label: m.id })),
  },
};
const MODEL = /^[A-Za-z0-9][\w.\-:/]{0,99}$/, KEY = /^[\x21-\x7e]{10,300}$/; // printable ASCII, no spaces
// Left out of the list: paid tiers, and models that do not chat (embeddings, speech, images, safety filters...).
const HIDDEN = /\bpro\b|embed|tts|whisper|speech|audio|transcri|image|imagen|veo|live|guard|aqa|learnlm|robotics|computer-use|orpheus|compound/i;

/** `next`: another model may still answer. `gone`: this one never will again. */
export class AiError extends Error {
  constructor(message, status = 502, { next = false, gone = false } = {}) { super(message); Object.assign(this, { status, next, gone }); }
}
function provider(id) {
  if (!Object.hasOwn(PROVIDERS, id)) throw new AiError("Unknown AI provider.", 400);
  return PROVIDERS[id];
}

export function resolveKey(id, userKey, env = process.env) {
  const p = provider(id), key = typeof userKey === "string" ? userKey.trim() : "";
  if (key && !KEY.test(key)) throw new AiError("That API key doesn't look right.", 400);
  if (key || env[p.envKey]) return key || String(env[p.envKey]).trim();
  throw new AiError(`Add your free ${p.label} API key in AI settings to use the tutor.`, 400);
}

async function call(p, url, init) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(45_000) }).catch(() => { throw new AiError(`Couldn't reach ${p.label}. Try again.`); });
  const body = await r.json().catch(() => ({}));
  if (r.ok) return body;
  const error = (Array.isArray(body) ? body[0] : body)?.error, detail = String(error?.message ?? error ?? "").slice(0, 200);
  if (r.status === 401 || r.status === 403 || /api key/i.test(detail)) throw new AiError(`${p.label} rejected the API key. Check it in AI settings.`, 400);
  if (r.status === 429 || r.status === 413) throw new AiError(`${p.label}'s free limit is reached for now. Wait a minute, or pick another model in AI settings.`, 429, { next: true });
  if (r.status === 404 || /model/i.test(detail)) throw new AiError(`${p.label} can't use that model. Pick another one in AI settings.`, 400, { next: true, gone: true });
  throw new AiError(`${p.label} failed (HTTP ${r.status})${detail ? `: ${detail}` : ""}.`, 502, { next: r.status >= 500 });
}

/** The free chat models of a key: [{ id, label }], the suggested ones first. */
export async function listModels(id, key) {
  const p = provider(id), rank = (m) => (p.prefer.indexOf(m.id) + 1 || 99);
  return p.models(await call(p, p.modelsUrl, { headers: p.modelsHeaders(key) }))
    .filter((m) => MODEL.test(m.id) && !HIDDEN.test(m.id))
    .sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
}

/** messages: [{ role: "user"|"assistant", content }]. Returns { text, model, gone }: gone means the chosen model no longer exists. */
export async function chat(id, key, model, system, messages) {
  const p = provider(id);
  if (model && !MODEL.test(model)) throw new AiError("Pick a model in AI settings.", 400);
  let failure;
  const attempt = async (m) => {
    try {
      const body = await call(p, p.chatUrl, {
        method: "POST", headers: { "content-type": "application/json", ...bearer(key) },
        body: JSON.stringify({ model: m, max_tokens: p.maxTokens, temperature: 0.4, messages: [{ role: "system", content: system }, ...messages] }),
      });
      const [choice] = body.choices || [], text = String(choice?.message?.content ?? "").trim();
      if (!text) throw new AiError(choice?.finish_reason === "length" ? "The model ran out of room before answering. Ask a shorter question, or pick another model." : "The model returned an empty answer. Try again, or pick another model.");
      return { text, model: m, gone: Boolean(model && failure?.gone) };
    } catch (e) {
      if (!e.next) throw e;
      failure ??= e; // the first one is about the model the learner chose
    }
  };
  const known = [...new Set([model, ...p.prefer].filter(Boolean))];
  for (const m of known) { const answer = await attempt(m); if (answer) return answer; }
  const other = failure.gone && (await listModels(id, key)).find((m) => !known.includes(m.id));
  const answer = other && await attempt(other.id);
  if (answer) return answer;
  throw failure;
}
