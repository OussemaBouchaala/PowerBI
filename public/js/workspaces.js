// The five lab workspaces. Each one fills `host`, calls save(work) on every change and returns
// { work(), text(): the work in words for the tutor, solution(): HTML }.

import { esc } from "./render.js";
import { icon, on, options } from "./ui.js";
import { isErr } from "./pq/m.js";
import { STEPS, TYPES, runQuery } from "./pq/query.js";
import { labModel, labQueries, solutionOf } from "./checks.js";
import { build, readFilters, readRef } from "./dax/engine.js";
import { BASE, getModel } from "./data.js";
import { AXES, daxCell, highlight, written } from "./cell.js";
import { isBlank, show } from "./dax/values.js";
import { VISUALS, chartHtml, matrixHtml, tableHtml } from "./viz.js";

const code = (text) => `<pre class="code"><code>${highlight(text)}</code></pre>`;

/** Tables and measures to click into the editor. */
export function fieldList(host, engine, insert) {
  const { tables } = engine.model, own = [...engine.measures.values()];
  host.innerHTML = `${own.length ? `<details open><summary>Measures</summary><p>${own.map((m) => `<button type="button" class="chip" data-insert="[${esc(m.name)}]">${esc(m.name)}</button>`).join("")}</p></details>` : ""}
    ${Object.keys(tables).map((t) => `<details><summary>${esc(t)} <small>${tables[t].length} rows</small></summary><p>${engine.columns(t).map((c) => `<button type="button" class="chip" data-insert="${esc(written(t, c))}">${esc(c)}</button>`).join("")}</p><button type="button" class="link" data-rows="${esc(t)}">See the first rows</button><div></div></details>`).join("")}`;
  on(host, "click", "[data-insert]", (b) => insert(b.dataset.insert));
  on(host, "click", "[data-rows]", (b) => { b.nextElementSibling.innerHTML = b.nextElementSibling.innerHTML ? "" : tableHtml(engine, b.dataset.rows, { limit: 5 }); });
}

function dax(host, lab, saved, save) {
  const model = labModel(lab, getModel()), text = typeof saved === "string" ? saved : lab.starter;
  host.innerHTML = `${lab.setup ? `<details><summary>Already in the model</summary>${code(lab.setup)}</details>` : ""}<div class="editor-host"></div><details class="fields"><summary>Tables and fields</summary><div></div></details>`;
  const [by = "", filter = ""] = (lab.by?.[0] || "").split(" | ");
  const cell = daxCell(host.querySelector(".editor-host"), { code: text, base: lab.setup, by, filter: filter.split(";")[0], model, controls: Boolean(lab.by), label: "Your DAX", onInput: (v) => save(v.code) });
  fieldList(host.querySelector(".fields div"), build(model, lab.setup || "").engine, (x) => cell.editor.insert(x));
  return { work: () => cell.editor.value, text: () => `Already defined:\n${lab.setup || "nothing"}\n\nMy DAX:\n${cell.editor.value}`, solution: () => `${code(lab.solution)}<p class="muted small">Any formula that gives the same numbers passes too.</p>` };
}

// ---- Power Query
const TYPE_MARK = { text: "ABC", number: "1.2", whole: "123", date: "Date" };
const cellHtml = (v) => (isErr(v) ? `<td class="bad" title="${esc(v.error)}">Error</td>` : isBlank(v) ? `<td class="null">null</td>` : `<td>${esc(typeof v === "number" ? show(v).replaceAll(",", "") : v)}</td>`);
function queryHtml(t) {
  const quality = (i) => { const col = t.rows.map((r) => r[i]), bad = col.filter(isErr).length, empty = col.filter((v) => isBlank(v) || v === "").length; return [bad && `${bad} error${bad > 1 ? "s" : ""}`, empty && `${empty} empty`].filter(Boolean).join(", "); };
  return `<div class="scroll"><table class="query"><thead><tr>${t.columns.map((c, i) => `<th scope="col"><small title="${esc(TYPES[t.types[c]] || "Any type")}">${TYPE_MARK[t.types[c]] || "Any"}</small> ${esc(c)}<br><em>${quality(i) || "ok"}</em></th>`).join("")}</tr></thead><tbody>${t.rows.slice(0, 50).map((r) => `<tr>${r.map(cellHtml).join("")}</tr>`).join("")}</tbody></table></div><p class="muted small">${t.rows.length} rows, ${t.columns.length} columns</p>`;
}
const paramText = (p = {}) => Object.values(p.types ? Object.entries(p.types).map(([c, t]) => `${c} as ${TYPES[t]}`) : p).flat().filter((x) => x !== "").join(", ");
function pq(host, lab, saved, save) {
  const queries = labQueries(lab), [name, ...others] = Object.keys(queries), target = runQuery({ name, source: queries[name], steps: lab.solution }, queries).tables.at(-1);
  let steps = Array.isArray(saved) ? structuredClone(saved) : [], at = steps.length, tab = "data", editing = null; // editing: { type, params, i }
  host.innerHTML = `<div class="tabs" role="tablist">${[["data", name], ...others.map((q) => [`q:${q}`, q]), ["target", "Target"], ["m", "M code"]].map(([id, label]) => `<button type="button" role="tab" data-tab="${esc(id)}">${esc(label)}</button>`).join("")}</div><div class="view"></div>
    <div class="steps"><section><h3>Applied steps</h3><ol></ol></section><section><h3 class="form-title"></h3><select aria-label="Step to add"></select><form></form></section></div>`;
  const $ = (s) => host.querySelector(s), run = () => runQuery({ name, source: queries[name], steps }, queries);
  const picker = `<option value="">Choose a step…</option>${Object.entries(Object.groupBy(Object.keys(STEPS), (k) => STEPS[k].group)).map(([group, keys]) => `<optgroup label="${group}">${keys.map((k) => `<option value="${k}">${esc(STEPS[k].label)}</option>`).join("")}</optgroup>`).join("")}`;
  const field = (table) => ([key, kind, label, choices]) => {
    const value = editing.params[key], list = kind.startsWith("other") ? queries[editing.params.query || others[0]]?.columns || [] : table.columns, wrap = (input) => `<label>${esc(label)} ${input}</label>`;
    if (kind === "cols" || kind === "otherCols") return `<fieldset><legend>${esc(label)}</legend>${list.map((c) => `<label class="tick"><input type="checkbox" name="${key}" value="${esc(c)}"${(value || []).includes(c) ? " checked" : ""}> ${esc(c)}</label>`).join("")}</fieldset>`;
    if (kind === "col" || kind === "otherCol") return wrap(`<select name="${key}">${options(list, value)}</select>`);
    if (kind === "query") return wrap(`<select name="${key}">${options(others, value)}</select>`);
    if (kind === "select") return wrap(`<select name="${key}">${options(Object.entries(choices), value)}</select>`);
    return wrap(`<input name="${key}" type="${kind}"${kind === "number" ? " min=\"0\"" : ""} autocomplete="off" value="${esc(value ?? "")}">`);
  };
  const draw = () => {
    const res = run(), last = res.tables.length - 1, shown = Math.min(at, last);
    host.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    $(".view").innerHTML = tab === "m" ? code(res.m) : tab === "target" ? queryHtml(target) : tab.startsWith("q:") ? queryHtml(queries[tab.slice(2)])
      : `${res.error ? `<p class="error" role="alert"><b>${esc(res.names[res.errorStep])}</b> fails. ${esc(res.error)}</p>` : ""}${queryHtml(res.tables[shown])}`;
    $("ol").innerHTML = ["Source", ...res.names].map((title, i) => `<li class="${i === shown ? "now" : ""}${res.errorStep === i - 1 && i ? " bad" : ""}"><button type="button" data-step="${i}"${i === shown ? ' aria-current="step"' : ""}>${esc(title)} <small>${i ? esc(paramText(steps[i - 1].params)) : ""}</small></button>${i && STEPS[steps[i - 1].type] ? `<button type="button" class="link" data-edit="${i - 1}">Edit</button><button type="button" class="quiet" data-remove="${i - 1}" aria-label="Remove ${esc(title)}">${icon("close")}</button>` : ""}</li>`).join("");
    $(".form-title").textContent = editing?.i >= 0 ? `Edit: ${STEPS[editing.type].label}` : at < steps.length ? `Insert a step after “${["Source", ...res.names][at]}”` : "Add a step";
    $(".steps select").hidden = editing?.i >= 0;
    $(".steps select").innerHTML = picker;
    $(".steps select").value = editing?.type || "";
    const before = res.tables[Math.min(editing?.i ?? at, last)];
    $("form").innerHTML = editing ? `${STEPS[editing.type].fields.filter(([, kind]) => !(kind === "query" && !others.length)).map(field(before)).join("")}<p class="row"><button class="btn primary">${editing.i >= 0 ? "Save the step" : "Add the step"}</button><button type="button" class="btn" data-cancel>Cancel</button></p>` : "";
  };
  const params = () => { const data = new FormData($("form")); return Object.fromEntries(STEPS[editing.type].fields.map(([key, kind]) => [key, /ols$/.test(kind) ? data.getAll(key) : data.get(key) ?? ""])); };
  const commit = () => { editing = null; tab = "data"; save(steps); draw(); };
  on(host, "click", "[data-tab]", (b) => { tab = b.dataset.tab; draw(); });
  on(host, "click", "[data-step]", (b) => { at = Number(b.dataset.step); editing = null; tab = "data"; draw(); });
  on(host, "click", "[data-edit]", (b) => { const i = Number(b.dataset.edit); at = i + 1; editing = { ...structuredClone(steps[i]), i }; editing.params ??= {}; draw(); });
  on(host, "click", "[data-remove]", (b) => { steps.splice(Number(b.dataset.remove), 1); at = Math.min(at, steps.length); commit(); });
  on(host, "click", "[data-cancel]", () => { editing = null; draw(); });
  on(host, "change", ".steps > section > select", (s) => { editing = s.value ? { type: s.value, params: {} } : null; draw(); $("form select, form input")?.focus(); });
  on(host, "change", 'form [name="query"]', () => { editing.params = params(); draw(); }); // the other query's columns change with it
  host.addEventListener("submit", (e) => {
    e.preventDefault();
    const done = { type: editing.type, params: params() };
    if (editing.i >= 0) steps[editing.i] = done; else steps.splice(at, 0, done), at++;
    commit();
  });
  draw();
  return {
    work: () => steps, text: () => `My query:\n${run().m}`,
    solution: () => `<ol>${lab.solution.map((s) => `<li>${esc(STEPS[s.type].label)}${s.params ? `: ${esc(paramText(s.params))}` : ""}</li>`).join("")}</ol>${code(runQuery({ name, source: queries[name], steps: lab.solution }, queries).m)}`,
  };
}

// ---- modeling: click a column, then the column it matches in another table
const CARDS = [["many-to-one", "Many to one (*:1)"], ["one-to-many", "One to many (1:*)"], ["one-to-one", "One to one (1:1)"], ["many-to-many", "Many to many (*:*)"]];
function model(host, lab, saved, save) {
  const { tables } = getModel(), start = { rels: [], dateTable: "", ...lab.start, ...(saved?.rels && saved) }, dateTable = () => host.querySelector("[name=dateTable]").value;
  let rels = structuredClone(start.rels), from = null;
  host.innerHTML = `<p class="muted small">Click a column, then the matching column of another table.</p><div class="diagram"><svg aria-hidden="true"></svg>${lab.tables.map((t) => `<section><h4>${esc(t)}</h4>${Object.keys(tables[t][0]).map((c) => `<button type="button" data-ref="${esc(`${t}[${c}]`)}" aria-pressed="false">${esc(c)}</button>`).join("")}</section>`).join("")}</div>
    <h3>Relationships</h3><ul class="rels"></ul><label>Date table <select name="dateTable">${options([["", "Not marked"], ...lab.tables], start.dateTable)}</select></label>`;
  const diagram = host.querySelector(".diagram"), svg = host.querySelector("svg"), save_ = () => save({ rels, dateTable: dateTable() });
  const lines = () => { // from the middle of one column's side to the other's
    const o = diagram.getBoundingClientRect(), box = (ref) => diagram.querySelector(`[data-ref="${CSS.escape(ref)}"]`)?.getBoundingClientRect();
    svg.innerHTML = rels.map((r) => {
      const a = box(r.from), b = box(r.to);
      if (!a || !b) return "";
      const below = Math.abs(a.x - b.x) < 9, right = below ? a.right + 40 < o.right : a.x < b.x, back = below ? !right : right; // tables above each other are joined on their outer side
      const x1 = (right ? a.right : a.x) - o.x, x2 = (back ? b.x : b.right) - o.x, y1 = a.y + a.height / 2 - o.y, y2 = b.y + b.height / 2 - o.y, bend = below ? x1 + (right ? 26 : -26) : (x1 + x2) / 2;
      return `<path class="${r.inactive ? "inactive" : ""}" d="M${x1} ${y1}C${bend} ${y1} ${bend} ${y2} ${x2} ${y2}"/><circle cx="${x1}" cy="${y1}" r="3.5"/><circle cx="${x2}" cy="${y2}" r="3.5"/>`;
    }).join("");
  };
  const draw = () => {
    diagram.querySelectorAll("[data-ref]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ref === from)));
    host.querySelector(".rels").innerHTML = rels.map((r, i) => `<li data-i="${i}"><b>${esc(r.from)} → ${esc(r.to)}</b><select name="card" aria-label="Cardinality">${options(CARDS, r.card)}</select><select name="dir" aria-label="Cross-filter direction">${options([["single", "Single direction"], ["both", "Both directions"]], r.dir)}</select>
      <label class="tick"><input type="checkbox" name="active"${r.inactive ? "" : " checked"}> Active</label><button type="button" class="quiet" data-remove aria-label="Remove ${esc(`${r.from} to ${r.to}`)}">${icon("close")}</button></li>`).join("") || `<li class="muted">None yet.</li>`;
    lines();
  };
  on(host, "click", "[data-ref]", (b) => {
    const { ref } = b.dataset;
    if (from && from.split("[")[0] !== ref.split("[")[0]) { rels.push({ from, to: ref, card: "many-to-one", dir: "single" }); from = null; save_(); } else from = from === ref ? null : ref;
    draw();
  });
  on(host, "click", "[data-remove]", (b) => { rels.splice(b.closest("li").dataset.i, 1); save_(); draw(); });
  host.addEventListener("change", ({ target: t }) => {
    const r = rels[t.closest("li")?.dataset.i];
    if (r && t.name === "active") { if (t.checked) delete r.inactive; else r.inactive = true; } else if (r) r[t.name] = t.value;
    save_();
    lines();
  });
  new ResizeObserver(lines).observe(diagram);
  draw();
  return {
    work: () => ({ rels, dateTable: dateTable() }), text: () => JSON.stringify({ rels, dateTable: dateTable() }),
    solution: () => `<ul>${solutionOf(lab).rels.map((r) => `<li>${esc(r.from)} → ${esc(r.to)}: many to one, single direction${r.inactive ? ", inactive" : ""}</li>`).join("")}<li>${esc(lab.dateTable)} marked as the date table</li></ul>`,
  };
}

function classify(host, lab, saved, save) {
  const answers = Array.isArray(saved) ? [...saved] : [];
  host.innerHTML = lab.items.map((it, i) => `<fieldset class="choice"><legend>${esc(it.name)}</legend>${lab.options.map((o) => `<label class="chip"><input type="radio" name="item${i}" value="${esc(o)}"${answers[i] === o ? " checked" : ""}> ${esc(o)}</label>`).join("")}</fieldset>`).join("");
  host.addEventListener("change", ({ target: t }) => { answers[Number(t.name.slice(4))] = t.value; save(answers); });
  return { work: () => answers, text: () => lab.items.map((it, i) => `${it.name}: ${answers[i] || "not answered"}`).join("\n"), solution: () => `<ul>${lab.items.map((it) => `<li>${esc(it.name)}: <b>${esc(it.answer)}</b>. ${esc(it.why)}</li>`).join("")}</ul>` };
}

function visual(host, lab, saved, save) {
  const pick = { visual: "", axis: "", measure: "", ...(saved?.visual !== undefined && saved) }, { engine } = build(getModel(), "Margin % = DIVIDE([Total Sales] - [Total Cost], [Total Sales])", BASE);
  host.innerHTML = `<p class="question">${esc(lab.question)}</p>${lab.filter ? `<p class="muted small">The page is filtered to ${esc(lab.filter.replace("]:", "] = "))}.</p>` : ""}
    <div class="row"><label>Visual <select name="visual">${options([["", "Choose…"], ...VISUALS], pick.visual)}</select></label><label>Axis <select name="axis">${options([["", "Nothing"], ...AXES], pick.axis)}</select></label><label>Value <select name="measure">${options([["", "Choose…"], ...["Total Sales", "Total Quantity", "Orders", "Margin %"]], pick.measure)}</select></label></div><div class="out"></div>`;
  const draw = () => {
    const out = host.querySelector(".out");
    if (!pick.visual || !pick.measure) { out.innerHTML = `<p class="muted">Choose a visual and a value to see it.</p>`; return; }
    const result = engine.matrix({ by: pick.axis && pick.visual !== "card" ? readRef(pick.axis) : null, measures: [pick.measure], filters: readFilters(lab.filter) });
    out.innerHTML = pick.visual === "table" ? matrixHtml(result) : chartHtml(pick.visual, result, { width: out.clientWidth });
  };
  host.addEventListener("change", ({ target: t }) => { pick[t.name] = t.value; save(pick); draw(); });
  draw();
  const best = solutionOf(lab), label = VISUALS.find(([v]) => v === best.visual)[1];
  return { work: () => pick, text: () => JSON.stringify(pick), solution: () => `<p>A <b>${esc(label.toLowerCase())}</b>${best.axis ? ` with <code>${esc(best.axis)}</code> on the axis and` : " with"} <code>[${esc(best.measure)}]</code> as the value.</p>` };
}

export const WORKSPACES = { dax, pq, model, classify, visual };
