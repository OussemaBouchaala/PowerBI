// The AI tutor's chat and its settings, both in popups.

import { esc } from "./render.js";
import { icon, on, options, popup, secret, wireSecret } from "./ui.js";
import { aiReady, api, ask, getAi, session, setAi } from "./store.js";
import { answerIn, markdown, NO_AI } from "./blocks.js";

const history = []; // kept while the page stays open
const PROMPTS = {
  lesson: ["Explain this page more simply", "Give me another real example", "Ask me a question about this"],
  lab: ["What is this lab asking for?", "Where should I start?", "Give me a hint"],
  sandbox: ["Explain what my DAX does", "Suggest a useful measure to try"],
};
const pageText = () => [...document.querySelectorAll("#app textarea")].map((t) => `The learner's code:\n${t.value}`).concat(document.getElementById("app").innerText).join("\n\n").slice(0, 6000);

export function openTutor() {
  const kind = location.hash.split("/")[1], box = popup("AI tutor", `<div class="messages" aria-live="polite"></div>
    <form><p class="row">${(PROMPTS[kind] || ["What should I learn next?", "Quiz me on DAX"]).map((p) => `<button type="button" class="chip" data-action="prompt">${p}</button>`).join("")}</p>
    <textarea rows="2" aria-label="Your question" placeholder="Ask about Power BI or this page"></textarea><p class="row"><button class="btn primary">Send</button><button type="button" class="link" data-action="ai-settings">AI settings</button></p></form>`, "side");
  const list = box.querySelector(".messages"), input = box.querySelector("textarea");
  const add = (role, text) => {
    const el = document.createElement("div");
    el.className = `message ${role}`;
    if (role === "user") el.textContent = text; else markdown(el, text);
    list.append(el);
    list.scrollTop = list.scrollHeight;
    return el;
  };
  if (history.length) history.forEach((m) => add(m.role, m.content));
  else list.innerHTML = aiReady() ? `<p class="muted">Ask anything about Power BI. The tutor sees the page you are on, and gives hints for labs rather than full answers.</p>` : `<p>${NO_AI}</p>`;
  const send = async (question) => {
    if (!question || !aiReady()) { if (!aiReady()) list.innerHTML = `<p>${NO_AI}</p>`; return; }
    input.value = "";
    add("user", question);
    history.push({ role: "user", content: question });
    const ok = await answerIn(add("assistant", ""), box.querySelector(".primary"), async () => {
      const text = await ask("tutor", { page: document.title, context: kind === "exam" ? "" : pageText(), messages: history.slice(-12) });
      history.push({ role: "assistant", content: text });
      return text;
    });
    if (!ok) history.pop();
    list.scrollTop = list.scrollHeight;
  };
  on(box, "submit", "form", (_, e) => { e.preventDefault(); send(input.value.trim()); });
  on(box, "keydown", "textarea", (_, e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input.value.trim()); } });
  on(box, "click", '[data-action="prompt"]', (btn) => send(btn.textContent));
  input.focus();
}

export function openAiSettings() {
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  const providers = session.me?.ai.providers || [], box = popup("AI tutor settings", "<form></form><p class=\"status\" role=\"status\"></p>");
  let ai = getAi(), models = [];
  const status = (text, bad) => { const el = box.querySelector(".status"); el.textContent = text; el.classList.toggle("error", Boolean(bad)); };
  if (!providers.length) return status("The tutor needs the site's server, and it cannot be reached now.", true);
  const form = box.querySelector("form"), provider = () => providers.find((p) => p.id === ai.provider) || providers[0];
  const list = () => (models.length ? models.map((m) => [m.id, m.label === m.id ? m.id : `${m.label} (${m.id})`]) : [[ai.model, ai.model || "Suggested model"]]);
  const draw = () => {
    const p = provider();
    form.innerHTML = `<p class="muted">Questions, feedback and lab hints, on a free model with your own free key.</p>
      <label>Provider <select name="provider">${options(providers.map((x) => [x.id, x.label]), p.id)}</select></label>
      <label>API key ${secret(`name="key" autocomplete="off" value="${esc(ai.key)}" placeholder="${p.siteKey ? "Optional: this site already has one" : "Paste your key"}"`, "key")}</label>
      <p class="muted small">Get one at <a href="${esc(p.keyUrl)}" target="_blank" rel="noopener noreferrer">${esc(new URL(p.keyUrl).host)}</a>. Use an account without billing, so nothing can ever be charged. The key stays in this browser and is only passed on to ${esc(p.label)}.</p>
      <label>Model <select name="model">${options(list(), ai.model)}</select></label>
      <p class="row"><button class="btn primary">Save and test</button><button type="button" class="btn" data-action="models">Load models</button>${ai.key ? `<button type="button" class="link" data-action="forget">Remove my key</button>` : ""}</p>`;
  };
  const read = () => { ai = { provider: form.provider.value, key: form.key.value.trim(), model: form.model.value }; };
  let latest = 0;
  const work = async (text, fn) => { // only the last thing asked for reports its end
    const turn = ++latest;
    status(text);
    let end;
    try { end = [await fn()]; } catch (e) { end = [e.message, true]; }
    if (turn === latest) status(...end);
  };
  const load = () => work("Loading the free models…", async () => {
    ({ models } = await api("models", { provider: ai.provider, key: ai.key }));
    if (!models.length) throw new Error("This key has no free chat model.");
    if (!models.some((m) => m.id === ai.model)) ai.model = models[0].id;
    draw();
    return `${models.length} free models. The first one is suggested.`;
  });
  draw();
  wireSecret(form);
  on(form, "change", "[name=provider]", () => { const saved = getAi(); ai = { key: "", model: "", ...(saved.provider === form.provider.value ? saved : {}), provider: form.provider.value }; models = []; draw(); status(""); });
  on(form, "change", "[name=key]", () => { read(); if (ai.key) load(); });
  on(form, "click", '[data-action="models"]', () => { read(); load(); });
  on(form, "click", '[data-action="forget"]', () => { setAi(null); ai = getAi(); models = []; draw(); status("Your key was removed from this browser."); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    read();
    setAi(ai);
    if (!aiReady()) return status("Saved. The tutor still needs an API key.", true);
    work("Saved. Asking a test question…", async () => { await ask("tutor", { page: "AI settings", messages: [{ role: "user", content: "Reply with one short sentence: what is a DAX measure?" }] }); ai = getAi(); draw(); return "It works. The tutor is ready."; });
  });
  form.key.focus();
}
