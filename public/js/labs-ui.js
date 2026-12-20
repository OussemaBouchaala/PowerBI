// Lab views: brief ("See it work first", then "Now your turn"), a workspace per lab kind, the checker and hints.

import { LABS, VISUAL_MEASURES, VISUAL_AXES, TRACKS } from "./curriculum.js";
import { parseBrief, parseLesson, md, esc } from "./render.js";
import { getModel } from "./data.js";
import { Engine } from "./dax.js";
import { checkDaxLab, checkPqLab, checkModelLab, checkClassifyLab, checkVisualLab, labQueries, makePqContext, buildEngine, fmtValue } from "./checks.js";
import { STEP_TYPES, runQuery, toM, isErr, show as showCell } from "./pq.js";
import { getState, update, award, toast } from "./store.js";
import { renderBlocks, bindBlockActions, on, loadBrief, runDefinitions, parseColRef, insertIndent, session, ask } from "./app.js";
import { chartSvg } from "./viz.js";
import { aiReady } from "./ai-settings.js";

function labState(id) { return getState().labs[id] || {}; }
function saveWork(id, work) {
  update((s) => { s.labs[id] = { ...(s.labs[id] || {}), work, at: Date.now() }; });
}

function resultsHtml(res) {
  return `<ul class="results">${res.results.map((r) => `<li class="${r.ok ? "ok" : "ko"}"><span aria-hidden="true">${r.ok ? "✓" : "✗"}</span> <b>${esc(r.name)}</b>${r.message ? ` <span>${esc(r.message)}</span>` : ""}</li>`).join("")}</ul>
    ${res.ok ? `<div class="callout key"><p class="label">Passed</p><p>Well done. This lab counts towards your track.</p></div>` : ""}`;
}

export async function renderLab(app, id) {
  const lab = LABS.find((l) => l.id === id);
  if (!lab) throw new Error("Unknown lab");
  const track = TRACKS.find((t) => t.id === lab.track);
  const lesson = track.lessons.find((l) => l.id === lab.after);
  document.title = `${lab.title} · Power BI Academy`;
  const brief = parseBrief(await loadBrief(id));
  const st = labState(id);
  const blocks = (text, key) => renderBlocks(parseLesson(text).flatMap((p) => (p.title ? [{ type: "md", text: `## ${p.title}` }] : []).concat(p.blocks)), { key });

  app.innerHTML = `
    <p class="crumbs"><a href="#/">Home</a> › <a href="#/track/${track.id}">${esc(track.title)}</a> › <a href="#/lesson/${lesson.id}">${esc(lesson.title)}</a> › Lab</p>
    <h1>🧪 ${esc(lab.title)}</h1>
    <p class="muted">${lab.minutes} min${st.passed ? " · ✅ passed" : ""}</p>
    ${brief.intro ? `<div class="brief-intro">${md(brief.intro)}</div>` : ""}
    ${brief.example ? `<section class="card example"><h2>See it work first</h2>${blocks(brief.example, `${id}-ex`)}</section>` : ""}
    <section class="card turn"><h2>Now your turn</h2>${blocks(brief.rest, `${id}-rest`)}</section>
    <section class="workspace" id="ws"></section>
    <div class="row lab-actions">
      <button class="btn primary" data-action="check">Check my work</button>
      ${brief.hints.length ? `<button class="btn" data-action="hint">Show a hint (${brief.hints.length})</button>` : ""}
      ${session.me && session.me.ai ? `<button class="btn" data-action="ai-hint">Ask the tutor for a nudge</button>` : ""}
      <button class="btn" data-action="solution" ${st.checks ? "" : "hidden"}>Show the solution</button>
    </div>
    <ol class="hints" aria-live="polite"></ol>
    <div id="lab-results" aria-live="polite"></div>
    <div id="lab-solution"></div>`;
  bindBlockActions(app, {});

  const ws = app.querySelector("#ws");
  const kinds = { dax: daxWorkspace, pq: pqWorkspace, model: modelWorkspace, classify: classifyWorkspace, visual: visualWorkspace };
  const api = kinds[lab.kind](ws, lab, st.work);

  let hintN = 0;
  on(app, "click", '[data-action="hint"]', (e, btn) => {
    if (hintN >= brief.hints.length) return;
    app.querySelector(".hints").insertAdjacentHTML("beforeend", `<li>${md(brief.hints[hintN++])}</li>`);
    btn.textContent = hintN >= brief.hints.length ? "No more hints" : `Show another hint (${brief.hints.length - hintN} left)`;
    btn.disabled = hintN >= brief.hints.length;
  });
  on(app, "click", '[data-action="ai-hint"]', async (e, btn) => {
    const out = app.querySelector("#lab-results");
    if (!aiReady(session.me)) { out.innerHTML = `<p class="hint">The AI tutor needs a free API key first. <button class="link" data-action="open-ai-settings">Open AI settings</button> to add a free Gemini or Groq key.</p>`; return; }
    btn.disabled = true;
    out.innerHTML = `<p class="muted">The tutor is looking at your work…</p>`;
    try {
      const last = api.check();
      const text = await ask("hint", {
        lab: lab.title,
        brief: `${brief.intro}\n\n${brief.rest}`.slice(0, 4000),
        work: api.describe().slice(0, 4000),
        result: last.results.filter((r) => !r.ok).map((r) => `${r.name}: ${r.message}`).join("\n").slice(0, 2000),
      });
      out.innerHTML = `<div class="callout analogy"><p class="label">Tutor nudge</p>${md(text)}</div>`;
    } catch (err) {
      out.innerHTML = `<p class="error">${esc(err.message)}</p>`;
    } finally {
      btn.disabled = false;
    }
  });
  on(app, "click", '[data-action="check"]', () => {
    const res = api.check();
    update((s) => {
      const cur = s.labs[id] || {};
      s.labs[id] = { ...cur, work: api.work(), checks: (cur.checks || 0) + 1, passed: !!(cur.passed || res.ok), at: Date.now() };
    });
    app.querySelector("#lab-results").innerHTML = resultsHtml(res);
    app.querySelector('[data-action="solution"]').hidden = false;
    if (res.ok) {
      award(`lab:${id}`, labState(id).solutionShown ? 40 : 100);
    }
  });
  on(app, "click", '[data-action="solution"]', (e, btn) => {
    if (btn.dataset.confirm !== "1") {
      btn.dataset.confirm = "1";
      btn.textContent = "Sure? Passing after this gives 40 XP instead of 100";
      return;
    }
    update((s) => { s.labs[id] = { ...(s.labs[id] || {}), solutionShown: true, at: Date.now() }; });
    app.querySelector("#lab-solution").innerHTML = `<div class="card"><h2>Solution</h2>${api.solution()}</div>`;
    btn.hidden = true;
  });
}

// ------------------------------------------------------------------------------------------- DAX

function daxWorkspace(ws, lab, work) {
  const setup = lab.setup || [];
  ws.innerHTML = `
    ${setup.length ? `<details class="setup"><summary>Already in the model for this lab (${setup.length})</summary><pre class="code" data-lang="dax"><code>${esc(setup.join("\n"))}</code></pre></details>` : ""}
    <label class="label" for="dax-code">Your DAX (one definition per line, indent continuation lines)</label>
    <textarea id="dax-code" class="code-input" rows="8" spellcheck="false">${esc(typeof work === "string" ? work : lab.starter || "")}</textarea>
    <div class="row controls"><label>Preview rows by <select id="dax-by">${VISUAL_AXES.map((a) => `<option value="${esc(a)}"${a === "Product[Category]" ? " selected" : ""}>${a ? esc(a) : "(total only)"}</option>`).join("")}</select></label>
      <button class="btn" data-action="dax-run">Run ▶ <small>(Ctrl+Enter)</small></button></div>
    <div id="dax-out" aria-live="polite"></div>`;
  const ta = ws.querySelector("#dax-code");
  let t;
  ta.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => saveWork(lab.id, ta.value), 600); });
  const run = () => {
    ws.querySelector("#dax-out").innerHTML = runDefinitions(setup.concat([ta.value]).join("\n"), ws.querySelector("#dax-by").value, "");
  };
  ta.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); }
    if (e.key === "Tab" && !e.shiftKey && !e.ctrlKey) insertIndent(e, ta);
  });
  on(ws, "click", '[data-action="dax-run"]', run);
  return {
    work: () => ta.value,
    describe: () => `Setup:\n${setup.join("\n")}\n\nLearner DAX:\n${ta.value}`,
    check: () => checkDaxLab(getModel(), lab, ta.value),
    solution: () => {
      const lines = [...new Set(lab.expects.map((e) => (e.type === "column" ? `${e.table}[${e.name}] = ${e.reference}` : `${e.name} = ${e.reference}`)))];
      return `<pre class="code" data-lang="dax"><code>${esc(lines.join("\n"))}</code></pre><p class="small muted">Other formulas that give the same numbers also pass.</p>`;
    },
  };
}

// ------------------------------------------------------------------------------------ Power Query

const TYPE_ICON = { text: "ABC", number: "1.2", whole: "123", date: "📅", any: "ABC123" };

function pqWorkspace(ws, lab, work) {
  const queries = labQueries(lab);
  const ctx = makePqContext(lab, queries);
  let steps = Array.isArray(work) ? work.map((s) => ({ type: s.type, params: { ...(s.params || {}) } })) : [];
  let selected = steps.length; // index into tables (0 = source)
  let showM = false;
  let showTarget = false;
  const others = Object.keys(queries).filter((q) => q !== lab.main);

  const tableHtml = (t, errorStep) => {
    if (!t) return "";
    return `<div class="table-wrap"><table class="preview pq-table"><thead><tr>${t.columns.map((c) => `<th scope="col"><span class="ty" title="${esc(t.types[c] || "any")}">${TYPE_ICON[t.types[c] || "any"]}</span> ${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${t.rows.slice(0, 50).map((r) => `<tr>${r.map((v) => `<td class="${isErr(v) ? "err" : v === null ? "null" : ""}"${isErr(v) ? ` title="${esc(v.error)}"` : ""}>${isErr(v) ? "Error" : v === null ? "null" : esc(fmtValue(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="small muted">${t.rows.length} rows · ${t.columns.length} columns${errorStep >= 0 ? "" : ""}</p>`;
  };

  const render = () => {
    const res = runQuery({ source: queries[lab.main], steps }, ctx);
    const last = res.tables.length - 1;
    if (selected > last) selected = last;
    const cur = res.tables[selected];
    const target = checkPqLab(lab, []).target;
    ws.innerHTML = `
      ${others.length ? `<p class="small">Queries in this file: <b>${esc(lab.main)}</b> (you are editing it)${others.map((q) => `, <button class="link" data-action="peek" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</p><div id="peek"></div>` : ""}
      <div class="pq">
        <div class="pq-main">
          <div class="row"><b>Preview after:</b> <span>${selected === 0 ? "Source" : esc(STEP_TYPES[steps[selected - 1].type].label)}</span>
            <button class="btn small" data-action="toggle-target">${showTarget ? "Hide" : "Show"} the target table</button>
            <button class="btn small" data-action="toggle-m">${showM ? "Hide" : "Show"} M code</button></div>
          ${res.error ? `<div class="error" role="alert">Step ${res.errorStep + 1} (${esc(STEP_TYPES[steps[res.errorStep].type] ? STEP_TYPES[steps[res.errorStep].type].label : "?")}) fails: ${esc(res.error)}</div>` : ""}
          ${tableHtml(cur)}
          ${showTarget ? `<h3>Target</h3>${tableHtml(target)}` : ""}
          ${showM ? `<h3>Advanced Editor</h3><pre class="code" data-lang="m"><code>${esc(toM({ name: lab.main, source: queries[lab.main], steps }))}</code></pre>` : ""}
        </div>
        <aside class="pq-steps">
          <h3>Applied steps</h3>
          <ol class="steps">
            <li><button class="step${selected === 0 ? " sel" : ""}" data-action="select-step" data-i="0">Source</button></li>
            ${steps.map((s, i) => `<li><button class="step${selected === i + 1 ? " sel" : ""}${res.errorStep === i ? " bad" : ""}" data-action="select-step" data-i="${i + 1}" title="${esc(JSON.stringify(s.params || {}))}">${esc(STEP_TYPES[s.type] ? STEP_TYPES[s.type].label : s.type)}${stepSummary(s)}</button>
              <button class="btn small icon" data-action="del-step" data-i="${i}" aria-label="Delete step ${i + 1}">✕</button></li>`).join("")}
          </ol>
          <h3>Add a step</h3>
          <label class="sr-only" for="step-type">Step type</label>
          <select id="step-type"><option value="">Choose a transformation…</option>${Object.entries(STEP_TYPES).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join("")}</select>
          <form id="step-form"></form>
          <p class="small muted">New steps are added after the last step. Deleting a step can break the steps after it, just like in Power BI.</p>
        </aside>
      </div>`;
    const sel = ws.querySelector("#step-type");
    sel.addEventListener("change", () => renderForm(sel.value, res.tables[last]));
  };

  const stepSummary = (s) => {
    const p = s.params || {};
    const bits = [p.col, p.cols && p.cols.join(", "), p.keep && `keep ${p.keep.join(", ")}`, p.to, p.fn, p.query, p.op].filter(Boolean);
    return bits.length ? `<small>: ${esc(bits.join(" · ").slice(0, 60))}</small>` : "";
  };

  const renderForm = (type, table) => {
    const form = ws.querySelector("#step-form");
    if (!type) { form.innerHTML = ""; return; }
    const def = STEP_TYPES[type];
    const cols = table ? table.columns : [];
    form.innerHTML = def.fields.map((f) => {
      const id = `f-${f.key}`;
      if (f.type === "col") return `<label for="${id}">${esc(f.label)}</label><select id="${id}" name="${f.key}">${f.optional ? `<option value=""></option>` : ""}${cols.map((c) => `<option>${esc(c)}</option>`).join("")}</select>`;
      if (f.type === "cols") return `<fieldset><legend>${esc(f.label)}</legend>${cols.map((c) => `<label class="check-label"><input type="checkbox" name="${f.key}" value="${esc(c)}"> ${esc(c)}</label>`).join("")}</fieldset>`;
      if (f.type === "select") return `<label for="${id}">${esc(f.label)}</label><select id="${id}" name="${f.key}">${f.options.map((o) => `<option>${esc(o)}</option>`).join("")}</select>`;
      if (f.type === "query") return `<label for="${id}">${esc(f.label)}</label><select id="${id}" name="${f.key}">${others.map((o) => `<option>${esc(o)}</option>`).join("")}</select>`;
      return `<label for="${id}">${esc(f.label)}</label><input id="${id}" name="${f.key}" type="${f.type === "number" ? "number" : "text"}" autocomplete="off">`;
    }).join("") + `<button class="btn primary" type="submit">Add step</button>`;
    form.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const params = {};
      for (const f of def.fields) {
        if (f.type === "cols") params[f.key] = fd.getAll(f.key);
        else params[f.key] = fd.get(f.key) ?? "";
      }
      steps.push({ type, params });
      selected = steps.length;
      saveWork(lab.id, steps);
      render();
      const added = ws.querySelector(`.step[data-i="${steps.length}"]`);
      if (added) added.focus();
    };
  };

  on(ws, "click", '[data-action="select-step"]', (e, b) => { selected = Number(b.dataset.i); render(); ws.querySelector(`.step[data-i="${selected}"]`).focus(); });
  on(ws, "click", '[data-action="del-step"]', (e, b) => { steps.splice(Number(b.dataset.i), 1); selected = steps.length; saveWork(lab.id, steps); render(); });
  on(ws, "click", '[data-action="toggle-m"]', () => { showM = !showM; render(); });
  on(ws, "click", '[data-action="toggle-target"]', () => { showTarget = !showTarget; render(); });
  on(ws, "click", '[data-action="peek"]', (e, b) => {
    const q = queries[b.dataset.q];
    ws.querySelector("#peek").innerHTML = `<h3>${esc(b.dataset.q)}</h3>${tableHtml(q)}`;
  });
  render();
  return {
    work: () => steps,
    describe: () => `Applied steps:\n${steps.map((s, i) => `${i + 1}. ${s.type} ${JSON.stringify(s.params || {})}`).join("\n")}\n\nM:\n${toM({ name: lab.main, source: queries[lab.main], steps })}`,
    check: () => checkPqLab(lab, steps),
    solution: () => `<ol>${lab.solution.map((s) => `<li>${esc(STEP_TYPES[s.type].label)}${s.params ? ` <code>${esc(Object.entries(s.params).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`).join(" · "))}</code>` : ""}</li>`).join("")}</ol>
      <pre class="code" data-lang="m"><code>${esc(toM({ name: lab.main, source: queries[lab.main], steps: lab.solution }))}</code></pre>`,
  };
}

// ---------------------------------------------------------------------------------------- Model

function modelWorkspace(ws, lab, work) {
  const model = getModel();
  const cols = Object.entries(model.tables).flatMap(([t, rows]) => Object.keys(rows[0]).map((c) => `${t}[${c}]`));
  const st = work && typeof work === "object" && !Array.isArray(work) ? work : { rels: [], dateTable: "" };
  let rels = (st.rels || []).slice();
  let dateTable = st.dateTable || "";
  const save = () => saveWork(lab.id, { rels, dateTable });
  const sel = (name, val, opts) => `<select name="${name}">${opts.map((o) => `<option value="${esc(o)}"${o === val ? " selected" : ""}>${esc(o || "—")}</option>`).join("")}</select>`;
  const render = () => {
    ws.innerHTML = `
      <div class="tables-grid">${Object.entries(model.tables).map(([t, rows]) => `<div class="table-card"><h3>${esc(t)}</h3><ul>${Object.keys(rows[0]).map((c) => `<li>${esc(c)}</li>`).join("")}</ul><small>${rows.length} rows</small></div>`).join("")}</div>
      <h3>Relationships</h3>
      <div class="rels">${rels.map((r, i) => `<fieldset class="rel" data-i="${i}"><legend class="sr-only">Relationship ${i + 1}</legend>
        <label>From ${sel("from", r.from, [""].concat(cols))}</label>
        <label>To ${sel("to", r.to, [""].concat(cols))}</label>
        <label>Cardinality ${sel("card", r.card, ["many-to-one", "one-to-many", "one-to-one", "many-to-many"])}</label>
        <label>Cross-filter ${sel("dir", r.dir, ["single", "both"])}</label>
        <button class="btn small icon" data-action="del-rel" data-i="${i}" aria-label="Delete relationship ${i + 1}">✕</button></fieldset>`).join("") || `<p class="muted">No relationships yet.</p>`}</div>
      <button class="btn" data-action="add-rel">+ New relationship</button>
      <p><label>Mark as date table: ${sel("dateTable", dateTable, ["", ...Object.keys(model.tables)])}</label></p>`;
  };
  ws.addEventListener("change", (e) => {
    const fs = e.target.closest(".rel");
    if (fs) { rels[Number(fs.dataset.i)][e.target.name] = e.target.value; save(); }
    if (e.target.name === "dateTable") { dateTable = e.target.value; save(); }
  });
  on(ws, "click", '[data-action="add-rel"]', () => { rels.push({ from: "", to: "", card: "many-to-one", dir: "single" }); save(); render(); });
  on(ws, "click", '[data-action="del-rel"]', (e, b) => { rels.splice(Number(b.dataset.i), 1); save(); render(); });
  render();
  return {
    work: () => ({ rels, dateTable }),
    describe: () => JSON.stringify({ rels, dateTable }),
    check: () => checkModelLab(lab, rels, dateTable),
    solution: () => `<ul>${lab.expected.map((e) => `<li>${esc(e.from)} → ${esc(e.to)}: many-to-one, single</li>`).join("")}<li>Mark ${esc(lab.dateTable)} as the date table</li></ul>`,
  };
}

function classifyWorkspace(ws, lab, work) {
  const answers = Array.isArray(work) ? work.slice() : [];
  ws.innerHTML = `<ol class="classify">${lab.items.map((it, i) => `<li><span>${esc(it.name)}</span>
    <select data-i="${i}" aria-label="${esc(it.name)}"><option value="">Choose…</option>${lab.options.map((o) => `<option${answers[i] === o ? " selected" : ""}>${esc(o)}</option>`).join("")}</select></li>`).join("")}</ol>`;
  ws.addEventListener("change", (e) => { answers[Number(e.target.dataset.i)] = e.target.value; saveWork(lab.id, answers); });
  return {
    work: () => answers,
    describe: () => lab.items.map((it, i) => `${it.name}: ${answers[i] || "?"}`).join("\n"),
    check: () => checkClassifyLab(lab, answers),
    solution: () => `<ul>${lab.items.map((it) => `<li>${esc(it.name)}: <b>${esc(it.answer)}</b></li>`).join("")}</ul>`,
  };
}

// --------------------------------------------------------------------------------------- Visual

function visualWorkspace(ws, lab, work) {
  const choice = work && typeof work === "object" && !Array.isArray(work) ? { ...work } : { visual: "", axis: "", measure: "" };
  const model = getModel();
  const defs = ["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]"].concat(Object.entries(VISUAL_MEASURES).map(([k, v]) => `${k} = ${v}`));
  const { engine } = buildEngine(model, defs);
  const filters = (lab.filters || []).map(([ref, v]) => { const c = parseColRef(ref); return Engine.colFilter(c.table, c.col, v); });
  ws.innerHTML = `<p class="lead">${esc(lab.question)}</p>
    ${lab.filters && lab.filters.length ? `<p class="small muted">Page filter: ${lab.filters.map(([c, v]) => `${esc(c)} = ${esc(v)}`).join(", ")}</p>` : ""}
    <div class="row controls">
      <label>Visual <select name="visual"><option value="">Choose…</option>${["bar", "column", "line", "pie", "card", "table"].map((v) => `<option${choice.visual === v ? " selected" : ""}>${v}</option>`).join("")}</select></label>
      <label>Axis / category <select name="axis">${VISUAL_AXES.map((a) => `<option value="${esc(a)}"${choice.axis === a ? " selected" : ""}>${a ? esc(a) : "(none)"}</option>`).join("")}</select></label>
      <label>Value <select name="measure"><option value="">Choose…</option>${Object.keys(VISUAL_MEASURES).map((m) => `<option${choice.measure === m ? " selected" : ""}>${esc(m)}</option>`).join("")}</select></label>
    </div>
    <div id="vis-out" class="vis-out"></div>`;
  const draw = () => {
    const out = ws.querySelector("#vis-out");
    if (!choice.visual || !choice.measure) { out.innerHTML = `<p class="muted">Choose a visual and a value to see it.</p>`; return; }
    const res = engine.matrix({ rows: choice.visual === "card" || !choice.axis ? null : parseColRef(choice.axis), measures: [choice.measure], filters });
    if (choice.visual === "table") {
      out.innerHTML = `<div class="table-wrap"><table class="matrix"><thead><tr><th>${esc(choice.axis)}</th><th class="num">${esc(choice.measure)}</th></tr></thead><tbody>${res.rows.map((r) => `<tr><th>${esc(fmtValue(r.key))}</th><td class="num">${esc(fmtValue(r.values[0]))}</td></tr>`).join("")}</tbody></table></div>`;
    } else {
      out.innerHTML = chartSvg(choice.visual, res.rows, choice.measure, res.total);
    }
  };
  ws.addEventListener("change", (e) => { choice[e.target.name] = e.target.value; saveWork(lab.id, choice); draw(); });
  draw();
  return {
    work: () => choice,
    describe: () => JSON.stringify(choice),
    check: () => checkVisualLab(lab, choice),
    solution: () => `<p>A <b>${esc(lab.best)}</b> chart${lab.expected.axis[0] ? ` with <code>${esc(lab.expected.axis[0])}</code> on the axis` : ""} and <code>[${esc(lab.expected.measure[0])}]</code> as the value.</p>`,
  };
}

void showCell; void toast;
