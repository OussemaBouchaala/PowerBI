// Writing and running DAX: the coloured editor, and a cell that shows what the definitions give in the model.

import { esc } from "./render.js";
import { on, options, icon } from "./ui.js";
import { build, readFilters, readRef, colFilter, isTable } from "./dax/engine.js";
import { DaxError } from "./dax/parse.js";
import { FUNCTIONS } from "./dax/functions.js";
import { getModel } from "./data.js";
import { chartHtml, gridHtml, labelText, matrixHtml, tableHtml, valueText } from "./viz.js";

export const AXES = ["Date[Year]", "Date[Quarter]", "Date[Month]", "Date[YearMonth]", "Product[Category]", "Product[Product]", "Product[Color]", "Customer[City]", "Customer[Segment]", "Customer[Customer]"];
/** Date is also a function, so DAX writes the table in quotes. */
export const written = (table, col) => `${table === "Date" ? "'Date'" : table}[${col}]`;

// ---- colours, for DAX and M
const TOKEN = /\/\/.*|--.*|\/\*[^]*?\*\/|"(?:[^"]|"")*"?|(?:'[^'\n]*'|\b\w+)?\[[^\]\n]*\]?|\b[a-z][\w.]*(?=\s*\()|\b(?:var|return|in|not|true|false|let|each|if|then|else|and|or)\b|\b\d+(?:\.\d+)?\b/gi;
const KINDS = [["c", /^(\/\/|--|\/\*)/], ["s", /^"/], ["r", /\[/], ["n", /^\d/], ["k", /^(var|return|in|not|true|false)$/i], ["k", /^(let|each|if|then|else|and|or)$/], ["f", /./]];
export function highlight(code) {
  let out = "", at = 0;
  for (const m of code.matchAll(TOKEN)) {
    out += `${esc(code.slice(at, m.index))}<i class="${KINDS.find(([, re]) => re.test(m[0]))[0]}">${esc(m[0])}</i>`;
    at = m.index + m[0].length;
  }
  return out + esc(code.slice(at));
}

// ---- editor
const plain = (s) => s.replaceAll("'", "").toLowerCase();
/** The function whose arguments the text ends in, and which argument it is. */
function calling(text) {
  const s = text.replace(/"(?:[^"]|"")*"?|\/\/.*|--.*/g, (x) => "_".repeat(x.length));
  let depth = 0, arg = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i] === ")") depth++;
    else if (s[i] === "," && !depth) arg++;
    else if (s[i] === "(" && depth-- <= 0) return { f: FUNCTIONS[s.slice(0, i).match(/[\w.]*$/)[0].toUpperCase()], arg };
  }
  return {};
}
/** names() lists what can be completed. Returns { value, set, insert, focus }. */
function daxEditor(host, { value, label, names, onInput = () => {}, onRun = () => {} }) {
  host.innerHTML = `<div class="editor"><pre aria-hidden="true"></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="${esc(label)}"></textarea></div><p class="assist"></p>`;
  const pre = host.querySelector("pre"), ta = host.querySelector("textarea"), assist = host.querySelector(".assist");
  const before = () => ta.value.slice(0, ta.selectionStart), word = () => before().match(/(?:'[^'\n]*'?|\w*)(?:\[[^\]\n]*)?$/)[0];
  let found = [], leaving = false;
  const paint = () => { pre.innerHTML = `${highlight(ta.value)}\n`; };
  const help = () => {
    assist.classList.remove("away");
    const w = plain(word()), { f, arg } = calling(before());
    found = w.length > 1 || w === "[" ? names().filter((n) => plain(n).startsWith(w) && plain(n) !== w).slice(0, 6) : [];
    assist.innerHTML = found.length ? found.map((n) => `<button type="button" class="chip" data-action="complete" data-name="${esc(n)}">${esc(n)}</button>`).join("")
      : f ? `<code>${esc(f.name)}(${f.params.map((p, i) => (i === Math.min(arg, f.params.length - 1) ? `<b>${esc(p)}</b>` : esc(p))).join(", ")})</code> ${esc(f.help)}` : "";
  };
  const insert = (text, over = "") => {
    ta.setRangeText(text, ta.selectionStart - over.length, ta.selectionEnd, "end");
    ta.focus();
    edited();
  };
  const edited = () => { paint(); help(); onInput(ta.value); };
  ta.addEventListener("input", edited);
  for (const type of ["click", "keyup"]) ta.addEventListener(type, (e) => { if (type === "click" || /^(Arrow|Home|End)/.test(e.key)) help(); });
  ta.addEventListener("blur", () => assist.classList.add("away")); // hidden but still there: a button that moves while it is pressed misses its click
  ta.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); onRun(); }
    else if (e.key === "Escape") { found = []; assist.textContent = ""; leaving = true; return; } // Escape, then Tab, leaves the editor
    else if (e.key === "Tab" && !e.shiftKey && !leaving) { e.preventDefault(); if (found.length) insert(found[0], word()); else insert("    "); }
    leaving = false;
  });
  assist.addEventListener("pointerdown", (e) => e.preventDefault()); // keeps the cursor in the editor
  on(assist, "click", '[data-action="complete"]', (btn) => insert(btn.dataset.name, word()));
  const set = (text) => { ta.value = text; paint(); };
  set(value);
  return { get value() { return ta.value; }, set, insert, focus: () => ta.focus() };
}

// ---- results
const errorHtml = ({ text = "", message, hint }) => `<p class="error" role="alert">${text ? `<code>${esc(text.split("\n")[0].slice(0, 80))}</code><br>` : ""}${esc(message)}${hint ? `<br><small>${esc(hint)}</small>` : ""}</p>`;
const listed = (values) => (values.length > 4 ? `${values.length} values, ${labelText(values[0])} to ${labelText(values.at(-1))}` : values.map(labelText).join(", ") || "no value");
const filterText = ({ cols, rows }) => (cols.some((c) => c.col === "#") ? `${rows.length} row${rows.length === 1 ? "" : "s"} of ${cols[0].table}`
  : cols.length > 1 ? `${cols.map((c) => written(c.table, c.col)).join(" and ")}: ${rows.length} combination${rows.length === 1 ? "" : "s"}` : `${written(cols[0].table, cols[0].col)} = ${listed(rows.map((r) => r[0]))}`);
/** The filters behind one number: those of the cell, then those inside each CALCULATE. */
function whyHtml(engine, name, filters, view) {
  const { value, steps } = engine.explain(name, filters, view), size = (t) => engine.model.tables[t].length;
  const list = (fs) => (fs.length ? fs.map((f) => `<code>${esc(filterText(f))}</code>`).join(" ") : "none, the whole model is visible");
  const read = (r) => r.map(([t, n]) => `${n.toLocaleString("en-US")} of ${size(t).toLocaleString("en-US")} ${esc(t)} rows`).join(", ");
  return `<p><b>[${esc(name)}] = ${esc(valueText(name, value) || "(blank)")}</b></p><ol>${steps.map((s, i) => `<li>${i ? `CALCULATE in [${esc(s.measure)}] changes the filters to` : "Filters of this cell"}: ${list(s.filters)}${s.read.length ? `<br><small>Reads ${read(s.read)}.</small>` : ""}</li>`).join("")}</ol>`;
}

/** Shows what the definitions give, and answers "Why this number?" when a number of the matrix is clicked. */
function showResult(out, { code, base = "", by = "", filter = "", visual = "matrix", model = getModel() }) {
  const { engine, defined, errors } = build(model, code, base), filters = readFilters(filter), html = [];
  const attempt = (fn, text) => { try { return fn(); } catch (e) { if (!(e instanceof DaxError)) throw e; errors.push({ text, message: e.message, hint: e.hint }); } };
  const values = defined.filter((d) => d.kind !== "column").map((d) => ({ ...d, v: attempt(() => engine.measure(d.name, filters), d.name) })); // finds the ones that fail or return a table
  const failed = new Set(errors.map((e) => e.text)), tables = values.filter((d) => isTable(d.v) && !(d.v.cols.length === 1 && d.v.rows.length < 2));
  const measures = values.filter((d) => !failed.has(d.name) && !tables.includes(d)).map((d) => d.name);
  const ask = { by: by && readRef(by), measures, filters };
  const result = measures.length ? attempt(() => engine.matrix(visual === "card" ? { ...ask, by: "" } : ask), "") : null;
  html.push(...errors.map(errorHtml));
  if (result) html.push(visual === "matrix" ? matrixHtml(result, true) : chartHtml(visual, result, { width: out.clientWidth }));
  html.push(...tables.map((d) => gridHtml(engine.grid(d.v), { caption: `${d.name}: a table of ${d.v.rows.length} rows` })));
  for (const [table, cols] of Object.entries(Object.groupBy(defined.filter((d) => d.kind === "column"), (d) => d.table))) if (!measures.length) html.push(tableHtml(engine, table, { marked: cols.map((c) => c.name), limit: 8 }));
  out.innerHTML = html.join("") || `<p class="muted">Define a measure (<code>Name = ...</code>) or a column (<code>Table[Name] = ...</code>).</p>`;
  if (result) out.insertAdjacentHTML("beforeend", `<div class="why" aria-live="polite"></div>`);
  out.onclick = (e) => { // one handler, replaced with every result
    const btn = e.target.closest('[data-action="why"]');
    if (!btn) return;
    const { row, col } = btn.dataset, r = result.rows[row], place = r ? [...filters, colFilter(result.by.table, result.by.col, r.key)] : filters;
    out.querySelector(".chosen")?.classList.remove("chosen");
    btn.classList.add("chosen");
    const why = out.querySelector(".why");
    why.innerHTML = whyHtml(engine, measures[col], place, { selected: filters, scope: r ? [result.by] : [] });
    why.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  return engine;
}

/** What the editor can complete: measures, columns, then functions. */
const namesOf = (engine) => [...[...engine.measures.values()].map((m) => `[${m.name}]`), ...Object.keys(engine.model.tables).flatMap((t) => engine.columns(t).map((c) => written(t, c))), ...Object.keys(FUNCTIONS).map((f) => `${f}(`)];

/** An editor with its result. opts: code, base, by, filter, visual, model, label, controls (rows, filter and visual can be changed), onInput, auto. */
export function daxCell(host, opts) {
  const view = { by: "", filter: "", visual: "matrix", ...opts }, model = opts.model || getModel();
  let engine = build(model, opts.code, opts.base).engine;
  const place = [view.by && `Rows: ${view.by}`, view.filter && `Filter: ${view.filter.replaceAll("]:", "] = ").replaceAll(";", ", ")}`].filter(Boolean).join(" · ");
  host.innerHTML = `<div class="cell"><div class="code-box"></div><div class="row"><button type="button" class="btn${opts.auto ? " primary" : ""}" data-action="run" title="Ctrl+Enter">${icon("play")} Run</button>${opts.controls
    ? `<label>Rows <select name="by">${options([["", "Total only"], ...AXES], view.by)}</select></label><label>Filter <select name="col">${options([["", "None"], ...AXES], view.filter.split(":")[0])}</select></label><select name="value" aria-label="Filter value"></select>
      <label>Show as <select name="visual">${options([["matrix", "Matrix"], ["bar", "Bar chart"], ["column", "Column chart"], ["line", "Line chart"], ["pie", "Pie chart"], ["card", "Card"]], view.visual)}</select></label>`
    : `<small class="muted">${esc(place)}</small>`}<span class="extra"></span></div><div class="out" aria-live="polite"></div></div>`;
  const $ = (s) => host.querySelector(s), out = $(".out");
  const run = () => { engine = showResult(out, { ...view, code: editor.value, model }); };
  const editor = daxEditor($(".code-box"), { value: opts.code, label: opts.label || "DAX definitions", names: () => namesOf(engine), onInput: () => opts.onInput?.({ ...view, code: editor.value }), onRun: run });
  on(host, "click", '[data-action="run"]', run);
  if (opts.controls) {
    const values = () => {
      const ref = $("[name=col]").value, list = ref ? engine.distinctValues(readRef(ref)) : [];
      $("[name=value]").innerHTML = options(list.map(labelText), view.filter.slice(view.filter.indexOf("]:") + 2));
      $("[name=value]").hidden = !ref;
    };
    values();
    on(host, "change", "select", (select) => {
      if (select.name === "col") values();
      const ref = $("[name=col]").value;
      Object.assign(view, { by: $("[name=by]").value, visual: $("[name=visual]").value, filter: ref ? `${ref}:${$("[name=value]").value}` : "" });
      opts.onInput?.({ ...view, code: editor.value });
      run();
    });
  }
  if (opts.auto) run();
  return { editor, run, get engine() { return engine; }, extra: $(".extra") };
}
