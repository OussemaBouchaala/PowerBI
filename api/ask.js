// AI tutor. Runs on a free Gemini or Groq model chosen in Settings (lib/ai.js). The request is built here from a few
// allowed fields; the browser chooses the provider, its own key and a model id, never the system prompt or token budget.
import { getUser, json, isSameOriginJson } from "../lib/session.js";
import { AiError, chat, resolveKey } from "../lib/ai.js";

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
  if (!isSameOriginJson(request)) return json({ error: "Bad request." }, 400);
  let body;
  try { body = JSON.parse((await request.text()).slice(0, 40000)); } catch { return json({ error: "Bad request." }, 400); }
  const mode = Object.hasOwn(MODES, body.mode) ? body.mode : null;
  const messages = mode && buildMessages(mode, body);
  if (!messages) return json({ error: "Nothing to ask." }, 400);
  try {
    const key = resolveKey(body.provider, body.key);
    const text = await chat(body.provider, key, typeof body.model === "string" ? body.model : "", MODES[mode], messages);
    return json({ text });
  } catch (e) {
    if (e instanceof AiError) return json({ error: e.message }, e.status);
    throw e;
  }
}
