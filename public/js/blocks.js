// The parts of a lesson or a lab brief: text, notes, questions, flashcards, live DAX and the mini report.

import { esc, inline, md, hashId } from "./render.js";
import { on, options } from "./ui.js";
import { build, colFilter } from "./dax/engine.js";
import { BASE, getModel } from "./data.js";
import { aiReady, ask, award, update } from "./store.js";
import { shuffle } from "./course.js";
import { chartHtml, valueText } from "./viz.js";
import { daxCell, highlight } from "./cell.js";

/** Markdown with coloured code. */
export function markdown(el, text) {
  el.innerHTML = md(text);
  el.querySelectorAll(".code:not([data-lang=text]) code").forEach((c) => { c.innerHTML = highlight(c.textContent); });
}
const note = (label) => (el, b) => { markdown(el, b.text); el.insertAdjacentHTML("afterbegin", `<p class="label">${label}</p>`); };
export const NO_AI = `The tutor needs a free API key first. <button type="button" class="link" data-action="ai-settings">Open AI settings</button>`;
/** Runs a question to the tutor and shows the answer, or what went wrong, in `out`. */
export async function answerIn(out, btn, question) {
  if (!aiReady()) { out.innerHTML = `<p>${NO_AI}</p>`; return false; }
  btn.disabled = true;
  out.innerHTML = `<p class="muted">The tutor is thinking…</p>`;
  try { markdown(out, await question()); return true; } catch (e) { out.innerHTML = `<p class="error">${esc(e.message)}</p>`; return false; } finally { btn.disabled = false; }
}

const BLOCKS = {
  md: (el, b) => markdown(el, b.text),
  hook: (el, b) => markdown(el, b.text),
  analogy: note("Analogy"),
  key: note("Key idea"),
  mistake: note("Common mistake"),
  reveal(el, b) { el.innerHTML = `<details><summary>${inline(b.title)}</summary><div></div></details>`; markdown(el.querySelector("div"), b.text); },
  predict(el, b) { el.innerHTML = `<details><summary><span class="label">Predict first</span>${inline(b.q)}<span class="btn small">Show the answer</span></summary><div></div></details>`; markdown(el.querySelector("div"), b.answer); },
  check(el, b, { lesson, onAnswer }) {
    el.innerHTML = `<p class="label">Check</p><p class="question">${inline(b.q)}</p><div class="options">${shuffle(b.options).map((o) => `<button type="button" class="option" data-right="${o.correct}">${inline(o.text)}</button>`).join("")}</div><p class="feedback" aria-live="polite"></p>`;
    let first = true;
    on(el, "click", ".option", (btn) => {
      const right = btn.dataset.right === "true";
      btn.classList.add(right ? "right" : "wrong");
      el.querySelector(".feedback").innerHTML = right ? `<b>Correct.</b> ${inline(b.why)}` : "<b>Not quite.</b> Think it over and try another one.";
      if (right) {
        el.querySelectorAll(".option").forEach((o) => { o.disabled = true; });
        el.classList.add("answered");
        if (first && lesson) award(`check:${lesson.id}:${hashId(b.q)}`, 10);
        onAnswer?.();
      } else btn.disabled = true;
      first = false;
    });
  },
  cards(el, b) { el.innerHTML = `<p class="label">Flashcards</p>${b.cards.map((c) => `<details><summary>${inline(c.q)}</summary><div>${inline(c.a)}</div></details>`).join("")}<p class="muted small">They join your Review deck when you finish the lesson.</p>`; },
  explain(el, b, { lesson }) {
    el.innerHTML = `<p class="label">Explain it</p><p class="question">${inline(b.prompt)}</p><textarea rows="4" aria-label="Your explanation" placeholder="Two to four sentences, in your own words"></textarea>
      <p class="row"><button type="button" class="btn" data-action="model">Compare with a model answer</button><button type="button" class="btn" data-action="feedback">Ask the tutor for feedback</button></p><div class="tutor-says" aria-live="polite"></div><div class="model" hidden></div>`;
    const mine = () => el.querySelector("textarea").value.trim(), long = () => mine().length >= 20;
    const earn = () => { if (lesson && long()) award(`explain:${lesson.id}`, 15); };
    markdown(el.querySelector(".model"), b.model);
    on(el, "click", '[data-action="model"]', () => { el.querySelector(".model").hidden = false; earn(); });
    on(el, "click", '[data-action="feedback"]', async (btn) => {
      const out = el.querySelector(".tutor-says");
      if (!long()) { out.innerHTML = `<p class="muted">Write a sentence or two first.</p>`; return; }
      if (await answerIn(out, btn, () => ask("feedback", { lesson: lesson?.title, prompt: b.prompt, model_answer: b.model, answer: mine() }))) earn();
    });
  },
  dax(el, b) {
    const cell = daxCell(el, { ...b, base: BASE });
    cell.extra.innerHTML = `<button type="button" class="link" data-action="sandbox">Open in the sandbox</button>`;
    on(el, "click", '[data-action="sandbox"]', () => {
      update((s) => { s.sandbox = { code: cell.editor.value, by: b.by, filter: b.filter.split(";")[0], visual: "matrix", at: Date.now() }; });
      location.hash = "#/sandbox";
    });
  },
  report,
};

/** Adds the blocks to a page. ctx: { lesson, onAnswer }. */
export function renderBlocks(host, blocks, ctx = {}) {
  for (const b of blocks) {
    const el = document.createElement("div");
    el.className = `block ${b.type}`;
    host.append(el);
    BLOCKS[b.type]?.(el, b, ctx);
  }
}

// A one-page report: slicers on top, and every bar or point filters the other visuals.
function report(el) {
  const { engine } = build(getModel(), "Margin % = DIVIDE([Total Sales] - [Total Cost], [Total Sales])", BASE);
  const state = { "Date[Year]": "", "Customer[City]": "", "Product[Category]": "", "Date[Month]": "" };
  const filters = (except) => Object.entries(state).filter(([ref, v]) => v !== "" && ref !== except).map(([ref, v]) => colFilter(...ref.slice(0, -1).split("["), ref === "Date[Year]" ? Number(v) : v));
  const slicer = (ref, name) => `<label>${name} <select data-slicer="${ref}">${options([["", "All"], ...engine.distinctValues({ table: ref.split("[")[0], col: name })])}</select></label>`;
  el.innerHTML = `<div class="row">${slicer("Date[Year]", "Year")}${slicer("Customer[City]", "City")}<button type="button" class="link" data-action="clear">Clear all filters</button></div><div class="kpis"></div>
    <div class="visuals"><section><h4>Total Sales by Category</h4><div data-visual="Product[Category]"></div></section><section><h4>Total Sales by Month</h4><div data-visual="Date[Month]"></div></section></div><p class="muted small" aria-live="polite"></p>`;
  const draw = () => {
    const { total } = engine.matrix({ measures: ["Total Sales", "Orders", "Margin %"], filters: filters() });
    el.querySelector(".kpis").innerHTML = ["Total Sales", "Orders", "Margin %"].map((m, i) => `<figure class="figure"><b>${esc(valueText(m, total[i]) || "(Blank)")}</b><figcaption>${m}</figcaption></figure>`).join("");
    el.querySelectorAll("[data-visual]").forEach((box) => {
      const ref = box.dataset.visual, [table, col] = ref.slice(0, -1).split("[");
      box.innerHTML = chartHtml(ref.startsWith("Date") ? "column" : "bar", engine.matrix({ by: { table, col }, measures: ["Total Sales"], filters: filters(ref) }), { width: box.clientWidth, field: ref, picked: state[ref] || null });
    });
    const on_ = Object.entries(state).filter(([, v]) => v !== "").map(([ref, v]) => `${ref} = ${v}`);
    el.querySelector("p").textContent = on_.length ? `Filters now: ${on_.join(", ")}.` : "Click a bar or a column to filter the rest of the page.";
  };
  const pick = (g) => { const { field, key } = g.dataset; state[field] = state[field] === key ? "" : key; draw(); el.querySelector(`[data-field="${field}"][data-key="${CSS.escape(key)}"]`)?.focus(); };
  on(el, "click", '[data-action="pick"]', pick);
  on(el, "keydown", '[data-action="pick"]', (g, e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(g); } });
  on(el, "change", "[data-slicer]", (s) => { state[s.dataset.slicer] = s.value; draw(); });
  on(el, "click", '[data-action="clear"]', () => { for (const k in state) state[k] = ""; el.querySelectorAll("select").forEach((s) => { s.value = ""; }); draw(); });
  draw();
}
