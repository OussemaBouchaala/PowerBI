// AI tutor (optional). Needs ANTHROPIC_API_KEY. The request to Claude is built here from a few allowed
// fields; the browser cannot choose the model, the token budget, tools or the system prompt.
import Anthropic from "@anthropic-ai/sdk";
import { getUser, json, isSameOriginJson } from "../lib/session.js";

const MODEL = "claude-opus-5-5";
const MAX_TOKENS = 1500;

const BASE = `You are a patient Power BI tutor inside "Power BI Academy", a self-paced course built around a sample model:
Sales (OrderID, OrderDate, CustomerKey, ProductKey, Quantity, UnitPrice, UnitCost), Product (ProductKey, Product, Category, Color, ListPrice, StandardCost),
Customer (CustomerKey, Customer, City, Segment), 'Date' (Date, Year, Quarter, MonthNum, Month, YearMonth; marked as date table).
Relationships are many-to-one, single direction, from Sales to each dimension. The learner is preparing for real-world work and the PL-300 exam.
Be concrete and short (under 200 words unless asked for more). Use Markdown with code blocks for DAX or M. Be accurate about Power BI;
if something depends on licences or recent product changes, say so.`;

const MODES = {
  tutor: `${BASE}\nAnswer the learner's questions. For exercises, guide with questions and hints before giving a full solution.`,
  feedback: `${BASE}\nThe learner wrote an explanation in their own words. Give feedback: first what is right, then what is missing or wrong, then one question that makes them think further. Do not just paste the model answer.`,
  hint: `${BASE}\nThe learner is stuck on a lab. Give ONE nudge that points at the next thing to look at or the concept they are missing. Never give the complete solution or the full formula.`,
};

const clip = (s, n) => (typeof s === "string" ? s.slice(0, n) : "");

function buildMessages(mode, body) {
  if (mode === "tutor") {
    const msgs = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    const clean = msgs
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .map((m) => ({ role: m.role, content: clip(m.content, 4000) }));
    while (clean.length && clean[0].role !== "user") clean.shift(); // a conversation must start with the learner
    // Merge consecutive turns from the same role so roles alternate.
    const out = [];
    for (const m of clean) {
      if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content += `\n\n${m.content}`;
      else out.push({ ...m });
    }
    if (!out.length || out[out.length - 1].role !== "user") return null;
    out[0].content = `(The learner is on the page: ${clip(body.page, 200)})\n\n${out[0].content}`;
    return out;
  }
  if (mode === "feedback") {
    if (!clip(body.answer, 10)) return null;
    return [{ role: "user", content: `Lesson: ${clip(body.lesson, 200)}\n\nPrompt: ${clip(body.prompt, 2000)}\n\nReference answer (for you, do not paste it): ${clip(body.model, 3000)}\n\nMy explanation:\n${clip(body.answer, 4000)}` }];
  }
  if (mode === "hint") {
    return [{ role: "user", content: `Lab: ${clip(body.lab, 200)}\n\nBrief:\n${clip(body.brief, 4000)}\n\nMy current work:\n${clip(body.work, 4000)}\n\nChecker output:\n${clip(body.result, 2000)}\n\nGive me one hint.` }];
  }
  return null;
}

export async function POST(request) {
  if (!(await getUser(request))) return json({ error: "Sign in first." }, 401);
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: "The AI tutor is not configured (set ANTHROPIC_API_KEY)." }, 503);
  if (!isSameOriginJson(request)) return json({ error: "Bad request." }, 400);
  let body;
  try { body = JSON.parse((await request.text()).slice(0, 40000)); } catch { return json({ error: "Bad request." }, 400); }
  const mode = Object.hasOwn(MODES, body.mode) ? body.mode : null;
  const messages = mode && buildMessages(mode, body);
  if (!messages) return json({ error: "Nothing to ask." }, 400);

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: MODES[mode],
      messages,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    if (response.stop_reason === "refusal") return json({ error: "The tutor can't help with that one. Try rephrasing your question." }, 422);
    const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
    return json({ text: text || "(no answer)" });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: "The tutor is busy. Try again in a minute." }, 429);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "The tutor's API key is invalid." }, 503);
    if (e instanceof Anthropic.APIError) return json({ error: `The tutor failed (${e.status ?? "network"}).` }, 502);
    throw e;
  }
}
