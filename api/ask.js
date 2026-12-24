// The AI tutor. The prompt is built here from a few allowed fields: the browser chooses the provider, its own key and a
// model, never the system prompt or the token budget.
import { json, withJson } from "../lib/session.js";
import { AiError, chat, resolveKey } from "../lib/ai.js";

const TUTOR = `You are a patient Power BI tutor inside "Power BI Academy", a self-paced course built around one sample model, the bike shop Velo Tunis (amounts in TND):
Sales (OrderID, OrderDate, ShipDate, CustomerKey, ProductKey, Quantity, UnitPrice, UnitCost), one row per order line; Stock (Date, ProductKey, Units), a month-end snapshot;
Product (ProductKey, Product, Category, Color, ListPrice, StandardCost); Customer (CustomerKey, Customer, City, Segment); 'Date' (Date, Year, Quarter, MonthNum, Month, YearMonth), marked as the date table, 2025 and 2026.
Relationships are many-to-one, single direction, from the facts to the dimensions; Sales[ShipDate] to 'Date'[Date] is inactive. Usual definitions: Sales[Amount] = Sales[Quantity] * Sales[UnitPrice], Total Sales = SUM(Sales[Amount]).
The learner prepares for real work and the PL-300 exam. Be concrete and short (under 200 words unless asked for more), in the learner's language. Use Markdown, with code blocks for DAX or M.
Be accurate about Power BI, and say so when something depends on the licence or changed recently.`;
const MODES = {
  tutor: `${TUTOR}\nAnswer the learner's questions. For exercises, guide with questions and hints before giving a full solution.`,
  feedback: `${TUTOR}\nThe learner explained something in their own words. Say what is right, then what is missing or wrong, then ask one question that makes them think further. Do not paste the reference answer.`,
  hint: `${TUTOR}\nThe learner is stuck on a lab. Give ONE nudge towards the next thing to look at or the idea they are missing. Never give the full solution or the full formula.`,
};
const clip = (s, n) => (typeof s === "string" ? s.slice(0, n) : "");

const MESSAGES = {
  tutor(b) {
    const turns = [];
    for (const m of Array.isArray(b.messages) ? b.messages.slice(-12) : []) {
      if (!["user", "assistant"].includes(m?.role) || !clip(m.content, 1).trim()) continue;
      if (turns.at(-1)?.role === m.role) turns.at(-1).content += `\n\n${clip(m.content, 4000)}`; // roles must alternate
      else if (turns.length || m.role === "user") turns.push({ role: m.role, content: clip(m.content, 4000) });
    }
    if (turns.at(-1)?.role !== "user") return null;
    turns[0].content = `(I am on the page "${clip(b.page, 200)}". What it shows, as reference:\n${clip(b.context, 6000)})\n\n${turns[0].content}`;
    return turns;
  },
  feedback: (b) => clip(b.answer, 10) && [{ role: "user", content: `Lesson: ${clip(b.lesson, 200)}\n\nPrompt: ${clip(b.prompt, 2000)}\n\nReference answer (for you, do not paste it): ${clip(b.model_answer, 3000)}\n\nMy explanation:\n${clip(b.answer, 4000)}` }],
  hint: (b) => [{ role: "user", content: `Lab: ${clip(b.lab, 200)}\n\nBrief:\n${clip(b.brief, 4000)}\n\nMy current work:\n${clip(b.work, 4000)}\n\nWhat the checker says:\n${clip(b.result, 2000)}\n\nGive me one hint.` }],
};

export const POST = (request) => withJson(request, 60_000, async (body) => {
  const messages = Object.hasOwn(MODES, body.mode) && MESSAGES[body.mode](body);
  if (!messages) return json({ error: "Nothing to ask." }, 400);
  try {
    return json(await chat(body.provider, resolveKey(body.provider, body.key), clip(body.model, 200), MODES[body.mode], messages));
  } catch (e) {
    if (e instanceof AiError) return json({ error: e.message }, e.status);
    throw e;
  }
});
