// Power BI Academy: router and views. No build step; ES modules; event delegation through data-action
// attributes (no inline handlers); every piece of text that reaches innerHTML goes through esc() or md().

import { TRACKS, LABS, BADGES, allLessons, labsFor } from "./curriculum.js";
import { EXAM_QUESTIONS } from "./exams.js";
import { parseLesson, parseBrief, md, esc, hashId } from "./render.js";
import { getModel } from "./data.js";
import { Engine, DaxError, SUPPORTED_FUNCTIONS } from "./dax.js";
import { splitDefinitions, buildEngine } from "./checks.js";
import { getState, update, award, xp, onChange, startSync, getSyncStatus, resetProgress, importProgress, toast, pushNow } from "./store.js";
import { levelOf, streaks, dayKey } from "./merge.js";
import { matrixHtml, tablePreviewHtml, chartSvg } from "./viz.js";
import { renderLab } from "./labs-ui.js";
import { getAiSettings, saveAiSettings, clearAiSettings, aiReady } from "./ai-settings.js";

const root = document.getElementById("app");
let app = root; // replaced by a fresh element on every route, so view listeners never pile up
const lessonCache = new Map();
export const session = { me: null };

export async function loadLesson(id) {
  if (!lessonCache.has(id)) {
    lessonCache.set(id, fetch(`/content/lessons/${id}.md`).then((r) => {
      if (!r.ok) throw new Error(`Lesson ${id} not found`);
      return r.text();
    }));
  }
  return lessonCache.get(id);
}
export async function loadBrief(id) {
  const r = await fetch(`/content/labs/${id}.md`);
  return r.ok ? r.text() : "";
}

// ----------------------------------------------------------------------------------------- helpers

export function on(root, type, selector, fn) {
  root.addEventListener(type, (e) => {
    const el = e.target.closest(selector);
    if (el && root.contains(el)) fn(e, el);
  });
}
const lessonById = (id) => allLessons().find((l) => l.id === id);
const trackById = (id) => TRACKS.find((t) => t.id === id);
function shuffle(a) {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}
function setTitle(t) { document.title = t ? `${t} · Power BI Academy` : "Power BI Academy"; }

function lessonStatus(id) {
  const l = getState().lessons[id];
  return l && l.done ? "done" : l ? "started" : "new";
}
function trackProgress(t) {
  const s = getState();
  const items = t.lessons.length + LABS.filter((l) => l.track === t.id).length + 1;
  const done = t.lessons.filter((l) => s.lessons[l.id] && s.lessons[l.id].done).length
    + LABS.filter((l) => l.track === t.id && s.labs[l.id] && s.labs[l.id].passed).length
    + (s.exams[t.id] && s.exams[t.id].passed ? 1 : 0);
  return { done, items, pct: Math.round((100 * done) / items) };
}

// ------------------------------------------------------------------------------------------ header

function renderHeader() {
  const s = getState();
  const total = xp();
  const lv = levelOf(total);
  const st = streaks(s);
  const due = dueCards().length;
  const sync = getSyncStatus();
  const h = document.getElementById("hud");
  h.innerHTML = `
    <span class="pill" title="Level ${lv.level}: ${lv.into} / ${lv.need} XP to the next level">Lv ${lv.level} · ${total} XP</span>
    <span class="pill" title="Days in a row with progress">🔥 ${st.current}</span>
    <span class="sync-dot ${esc(sync.mode)}" title="${esc(sync.text)}" aria-label="${esc(sync.text)}"></span>`;
  const rv = document.querySelector('[data-nav="review"]');
  if (rv) rv.innerHTML = `Review${due ? ` <span class="badge" aria-label="${due} cards due">${due}</span>` : ""}`;
}

// ------------------------------------------------------------------------------------------- router

const routes = [
  [/^#?\/?$/, viewHome],
  [/^#\/track\/([\w-]+)$/, viewTrack],
  [/^#\/lesson\/([\w-]+)$/, viewLesson],
  [/^#\/lab\/([\w-]+)$/, (id) => renderLab(app, id)],
  [/^#\/exam\/([\w-]+)$/, viewExam],
  [/^#\/sandbox$/, viewSandbox],
  [/^#\/review$/, viewReview],
  [/^#\/progress$/, viewProgress],
  [/^#\/roadmap$/, viewRoadmap],
];

async function route() {
  const hash = location.hash || "#/";
  document.querySelectorAll("[data-nav]").forEach((a) => a.removeAttribute("aria-current"));
  const nav = hash.split("/")[1] || "home";
  const cur = document.querySelector(`[data-nav="${nav}"]`);
  if (cur) cur.setAttribute("aria-current", "page");
  for (const [re, fn] of routes) {
    const m = hash.match(re);
    if (m) {
      app = document.createElement("div");
      root.replaceChildren(app);
      app.innerHTML = `<p class="muted">Loading…</p>`;
      try {
        await fn(m[1]);
      } catch (e) {
        console.error(e);
        app.innerHTML = `<div class="callout mistake"><p>Something went wrong: ${esc(e.message)}</p><p><a href="#/">Back home</a></p></div>`;
      }
      window.scrollTo(0, 0);
      const h1 = app.querySelector("h1");
      if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
      return;
    }
  }
  app = document.createElement("div");
  root.replaceChildren(app);
  app.innerHTML = `<h1>Not found</h1><p><a href="#/">Back home</a></p>`;
}

// ------------------------------------------------------------------------------------------ roadmap

function viewRoadmap() {
  setTitle("Roadmap");
  const s = getState();
  const next = nextStep();
  let total = 0, done = 0, minutesLeft = 0;
  const node = (kind, href, title, minutes, isDone, locked) => {
    total++;
    if (isDone) done++; else minutesLeft += minutes || 0;
    const here = !isDone && next && next.href === href;
    const cls = isDone ? "done" : here ? "here" : locked ? "locked" : "todo";
    const icon = isDone ? "✓" : kind === "lab" ? "🧪" : kind === "exam" ? "🎯" : "📖";
    const label = kind === "lab" ? "Lab" : kind === "exam" ? "Exam" : "Lesson";
    const inner = `<span class="rm-dot" aria-hidden="true">${icon}</span>
      <span class="rm-text"><small>${label}${minutes ? ` · ${minutes} min` : ""}</small><b>${esc(title)}</b>${here ? `<span class="rm-here">You are here</span>` : ""}</span>`;
    const sr = isDone ? " (done)" : here ? " (next step)" : locked ? " (locked)" : "";
    return `<li class="rm-node ${cls}">${locked && !isDone ? `<span class="rm-link" aria-disabled="true">${inner}<span class="sr-only">${sr}</span></span>` : `<a class="rm-link" href="${href}"${here ? ' aria-current="step"' : ""}>${inner}<span class="sr-only">${sr}</span></a>`}</li>`;
  };
  const stages = TRACKS.map((t, i) => {
    const items = [];
    let trackDone = true;
    for (const l of t.lessons) {
      const lDone = Boolean(s.lessons[l.id] && s.lessons[l.id].done);
      trackDone = trackDone && lDone;
      items.push(node("lesson", `#/lesson/${l.id}`, l.title, l.minutes, lDone, false));
      for (const lab of labsFor(l.id)) {
        const passed = Boolean(s.labs[lab.id] && s.labs[lab.id].passed);
        trackDone = trackDone && passed;
        items.push(node("lab", `#/lab/${lab.id}`, lab.title, lab.minutes, passed, !lDone));
      }
    }
    const ex = s.exams[t.id];
    trackDone = trackDone && Boolean(ex && ex.passed);
    items.push(node("exam", `#/exam/${t.id}`, `${t.title} exam`, 15, Boolean(ex && ex.passed), false));
    return `<section class="rm-stage${trackDone ? " complete" : ""}">
      <header class="rm-head"><span class="rm-num" aria-hidden="true">${trackDone ? "✓" : i + 1}</span>
        <div><h2><a href="#/track/${t.id}">${esc(t.title)}</a></h2>
        <p class="small muted">${esc(t.summary)}${t.exam ? ` <span class="tag">PL-300: ${esc(t.exam)}</span>` : ""}</p></div></header>
      <ol class="rm-nodes">${items.join("")}</ol>
    </section>`;
  }).join("");
  const pct = total ? Math.round((done / total) * 100) : 0;
  const hours = Math.round(minutesLeft / 6) / 10;
  app.innerHTML = `<h1>Roadmap</h1>
    <p class="lead">Your path from zero to the PL-300 exam: ${TRACKS.length} stages, each with lessons, hands-on labs and an exam. Labs open once you finish their lesson.</p>
    <div class="card rm-summary">
      <div class="rm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Course progress"><span style="width:${pct}%"></span></div>
      <p><b>${done} of ${total}</b> steps done (${pct}%)${minutesLeft ? ` · about <b>${hours} h</b> of work left` : ""}.</p>
      ${next ? `<a class="btn primary" href="${next.href}">Next: ${esc(next.label)} →</a>` : `<p class="callout key">Every step is done. You are ready to book the real PL-300 exam.</p>`}
    </div>
    <div class="roadmap">${stages}
      <section class="rm-stage rm-goal"><header class="rm-head"><span class="rm-num" aria-hidden="true">🏁</span>
        <div><h2>Goal: Microsoft PL-300</h2><p class="small muted">Power BI Data Analyst certification. Review your flashcards and retake any track exam below 100% before booking it.</p></div></header></section>
    </div>`;
}

// --------------------------------------------------------------------------------------------- home

function nextStep() {
  const s = getState();
  for (const l of allLessons()) {
    if (!(s.lessons[l.id] && s.lessons[l.id].done)) return { href: `#/lesson/${l.id}`, label: `Lesson: ${l.title}` };
    for (const lab of labsFor(l.id)) if (!(s.labs[lab.id] && s.labs[lab.id].passed)) return { href: `#/lab/${lab.id}`, label: `Lab: ${lab.title}` };
  }
  const t = TRACKS.find((t) => !(s.exams[t.id] && s.exams[t.id].passed));
  if (t) return { href: `#/exam/${t.id}`, label: `Exam: ${t.title}` };
  return null;
}

function viewHome() {
  setTitle("");
  const s = getState();
  const total = xp();
  const lv = levelOf(total);
  const st = streaks(s);
  const next = nextStep();
  const due = dueCards().length;
  const name = session.me && session.me.user ? session.me.user : "";
  app.innerHTML = `
    <section class="hero">
      <h1>${name ? `Welcome back, ${esc(name)}` : "Learn Power BI by doing"}</h1>
      <p class="lead">Power Query, modeling, DAX, visuals and the service, on one realistic dataset, with a real DAX engine running in your browser.</p>
      <div class="stats">
        <div class="stat"><b>${lv.level}</b><span>level</span><div class="meter" role="progressbar" aria-label="Progress to next level" aria-valuemin="0" aria-valuemax="${lv.need}" aria-valuenow="${lv.into}"><i style="width:${Math.round((100 * lv.into) / lv.need)}%"></i></div></div>
        <div class="stat"><b>${total}</b><span>XP</span></div>
        <div class="stat"><b>${st.current}</b><span>day streak (best ${st.best})</span></div>
        <div class="stat"><b>${due}</b><span>cards due</span></div>
      </div>
      <div class="row">
        ${next ? `<a class="btn primary" href="${next.href}">Continue: ${esc(next.label)} →</a>` : `<span class="callout key">Everything done. Time for the real PL-300!</span>`}
        ${due ? `<a class="btn" href="#/review">Review ${due} card${due > 1 ? "s" : ""}</a>` : ""}
        <a class="btn" href="#/roadmap">See the roadmap</a>
        <a class="btn" href="#/sandbox">Open the DAX sandbox</a>
      </div>
    </section>
    <h2>Tracks</h2>
    <div class="grid">
      ${TRACKS.map((t, i) => {
        const p = trackProgress(t);
        return `<a class="card track" href="#/track/${t.id}">
          <span class="icon" aria-hidden="true">${t.icon}</span>
          <h3>${i + 1}. ${esc(t.title)}</h3>
          <p>${esc(t.summary)}</p>
          ${t.exam ? `<p class="tag">PL-300: ${esc(t.exam)}</p>` : ""}
          <div class="meter" role="progressbar" aria-label="${esc(t.title)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}"><i style="width:${p.pct}%"></i></div>
          <small>${p.done} / ${p.items} done</small>
        </a>`;
      }).join("")}
    </div>`;
}

// -------------------------------------------------------------------------------------------- track

function viewTrack(id) {
  const t = trackById(id);
  if (!t) throw new Error("Unknown track");
  setTitle(t.title);
  const s = getState();
  const items = t.lessons.map((l) => {
    const st = lessonStatus(l.id);
    const labs = labsFor(l.id);
    return `<li class="lesson-item">
      <a href="#/lesson/${l.id}" class="lesson-link"><span class="status ${st}" aria-hidden="true">${st === "done" ? "✓" : st === "started" ? "◐" : "○"}</span>
        <span><b>${esc(l.title)}</b><small> · ${l.minutes} min${st === "done" ? " · done" : st === "started" ? " · in progress" : ""}</small></span></a>
      ${labs.length ? `<ul class="labs">${labs.map((lab) => {
        const ls = s.labs[lab.id];
        const open = st === "done";
        return `<li>${open ? `<a href="#/lab/${lab.id}">` : `<span class="locked" title="Finish the lesson to unlock">`}
          <span aria-hidden="true">${ls && ls.passed ? "✅" : open ? "🧪" : "🔒"}</span> Lab: ${esc(lab.title)} <small>· ${lab.minutes} min${ls && ls.passed ? " · passed" : open ? "" : " · locked"}</small>
          ${open ? "</a>" : "</span>"}</li>`;
      }).join("")}</ul>` : ""}
    </li>`;
  }).join("");
  const ex = s.exams[t.id];
  app.innerHTML = `
    <p class="crumbs"><a href="#/">Home</a> › ${esc(t.title)}</p>
    <h1><span aria-hidden="true">${t.icon}</span> ${esc(t.title)}</h1>
    <p class="lead">${esc(t.summary)}</p>
    <ol class="lessons">${items}</ol>
    <div class="card exam-card">
      <h2>Track exam</h2>
      <p>10 exam-style questions from this track. Pass with 80%.${ex ? ` Best score: <b>${ex.best}%</b>${ex.passed ? " ✓ passed" : ""}.` : ""}</p>
      <a class="btn primary" href="#/exam/${t.id}">${ex ? "Retake" : "Take"} the exam</a>
    </div>`;
}

// ------------------------------------------------------------------------------------------- lesson

export function renderBlocks(blocks, ctx) {
  return blocks.map((b, i) => renderBlock(b, `${ctx.key}-${i}`, ctx)).join("");
}

function renderBlock(b, key, ctx) {
  switch (b.type) {
    case "md": return md(b.text);
    case "hook": return `<div class="callout hook">${md(b.text)}</div>`;
    case "analogy": return `<div class="callout analogy"><p class="label">Analogy</p>${md(b.text)}</div>`;
    case "key": return `<div class="callout key"><p class="label">Key idea</p>${md(b.text)}</div>`;
    case "mistake": return `<div class="callout mistake"><p class="label">Common mistake</p>${md(b.text)}</div>`;
    case "reveal": return `<details class="reveal"><summary>${esc(b.title)}</summary>${md(b.text)}</details>`;
    case "predict": return `<div class="block predict" data-key="${key}">
        <p class="label">Predict first</p>${md(b.q)}
        <label class="sr-only" for="pr-${key}">Your guess</label>
        <textarea id="pr-${key}" rows="2" placeholder="Your guess (optional)"></textarea>
        <button class="btn" data-action="reveal-predict">Reveal the answer</button>
        <div class="answer" hidden>${md(b.answer)}</div></div>`;
    case "check": {
      const opts = shuffle(b.options.map((o, i) => ({ ...o, i })));
      const id = hashId(b.q);
      return `<fieldset class="block check" data-check="${id}" data-key="${key}">
        <legend class="label">Check</legend><p class="q">${md(b.q).replace(/^<p>|<\/p>$/g, "")}</p>
        <div class="options">${opts.map((o) => `<button class="option" data-action="answer" data-correct="${o.correct ? 1 : 0}">${md(o.text).replace(/^<p>|<\/p>$/g, "")}</button>`).join("")}</div>
        <div class="feedback" aria-live="polite"></div>
        <div class="why" hidden>${md(b.why)}</div></fieldset>`;
    }
    case "cards": return `<div class="block cards"><p class="label">Flashcards (added to your Review deck when you finish the lesson)</p>
        <div class="flip-grid">${b.cards.map((c) => `<details class="flip"><summary>${esc(c.q)}</summary><p>${esc(c.a)}</p></details>`).join("")}</div></div>`;
    case "explain": return `<div class="block explain" data-key="${key}">
        <p class="label">Explain it</p>${md(b.prompt)}
        <label class="sr-only" for="ex-${key}">Your explanation</label>
        <textarea id="ex-${key}" rows="4" placeholder="Write 2 to 4 sentences in your own words"></textarea>
        <div class="row">
          <button class="btn primary" data-action="explain-ai">Get feedback from the AI tutor</button>
          <button class="btn" data-action="explain-model">Compare with a model answer</button>
        </div>
        <div class="ai-out" aria-live="polite"></div>
        <div class="model" hidden><p class="label">A model answer</p>${md(b.model || "No model answer for this one.")}</div>
        <template class="prompt">${esc(b.prompt)}</template><template class="modeltext">${esc(b.model)}</template></div>`;
    case "dax": return daxBlockHtml(b, key);
    default: return "";
  }
}

function daxBlockHtml(b, key) {
  return `<div class="block dax" data-key="${key}" data-by="${esc(b.by)}" data-filter="${esc(b.filter)}">
    <div class="dax-head"><span class="label">DAX${b.by ? ` · rows: ${esc(b.by)}` : ""}${b.filter ? ` · filter: ${esc(b.filter.replace(":", " = "))}` : ""}</span>
      <span class="row"><button class="btn small primary" data-action="run-dax">Run ▶</button><button class="btn small" data-action="open-sandbox">Open in sandbox</button></span></div>
    <pre class="code" data-lang="dax"><code>${esc(b.code)}</code></pre>
    <div class="dax-out" aria-live="polite"></div></div>`;
}

export function parseColRef(ref) {
  const m = String(ref).match(/^'?([^'\[]+)'?\[([^\]]+)\]$/);
  return m ? { table: m[1], col: m[2] } : null;
}

// Run a set of definitions and return an HTML result (matrix, or a table preview for columns).
export function runDefinitions(code, by, filter) {
  const defs = splitDefinitions(code);
  const { engine, errors, defined } = buildEngine(getModel(), defs);
  if (errors.length) {
    const e = errors[0];
    return `<div class="error" role="alert"><b>Error</b> in <code>${esc(e.text.split("\n")[0])}</code>: ${esc(e.message)}${e.hint ? `<br><span class="hint">${esc(e.hint)}</span>` : ""}</div>`;
  }
  const measures = defined.filter((d) => d.kind === "measure").map((d) => d.name);
  const cols = defined.filter((d) => d.kind === "column");
  let html = "";
  if (cols.length && !measures.length) {
    const t = cols[cols.length - 1].table;
    html += tablePreviewHtml(engine, engine.resolveTable(t), cols.filter((c) => c.table.toLowerCase() === t.toLowerCase()).map((c) => c.name));
  }
  if (measures.length) {
    const filters = [];
    if (filter) {
      const [ref, ...v] = filter.split(":");
      const c = parseColRef(ref);
      const raw = v.join(":");
      if (c) filters.push(Engine.colFilter(c.table, c.col, /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw));
    }
    try {
      const rows = by ? parseColRef(by) : null;
      const res = engine.matrix({ rows, measures, filters });
      html += matrixHtml(res, by || "");
    } catch (e) {
      if (!(e instanceof DaxError)) throw e;
      html += `<div class="error" role="alert"><b>Error:</b> ${esc(e.message)}${e.hint ? `<br><span class="hint">${esc(e.hint)}</span>` : ""}</div>`;
    }
  }
  return html || `<p class="muted">Nothing to show: define a measure or a column.</p>`;
}

async function viewLesson(id) {
  const l = lessonById(id);
  if (!l) throw new Error("Unknown lesson");
  const t = trackById(l.track);
  setTitle(l.title);
  const parts = parseLesson(await loadLesson(id));
  const st = getState().lessons[id];
  if (!st) update((s) => { s.lessons[id] = { part: 0, done: false, at: Date.now() }; });
  const shown = Math.min(parts.length - 1, (getState().lessons[id] || {}).part || 0);
  const all = allLessons();
  const idx = all.findIndex((x) => x.id === id);
  const nextLesson = all[idx + 1];

  const partHtml = (p, i) => `<section class="part" data-part="${i}">
      ${p.title ? `<h2>${esc(p.title)}</h2>` : ""}
      ${renderBlocks(p.blocks, { key: `${id}-${i}` })}
    </section>`;

  app.innerHTML = `
    <p class="crumbs"><a href="#/">Home</a> › <a href="#/track/${t.id}">${esc(t.title)}</a> › ${esc(l.title)}</p>
    <h1>${esc(l.title)}</h1>
    <p class="muted">${l.minutes} min · part <span id="part-no">${shown + 1}</span> of ${parts.length}</p>
    <div id="parts">${parts.slice(0, shown + 1).map(partHtml).join("")}</div>
    <div id="lesson-foot"></div>`;

  const foot = document.getElementById("lesson-foot");
  const renderFoot = () => {
    const cur = (getState().lessons[id] || {}).part || 0;
    const done = (getState().lessons[id] || {}).done;
    if (cur < parts.length - 1) {
      foot.innerHTML = `<button class="btn primary" data-action="continue">Continue → ${esc(parts[cur + 1].title || "")}</button>`;
    } else {
      const labs = labsFor(id);
      foot.innerHTML = done
        ? `<div class="card done-card"><h2>Lesson complete ✓</h2>
            ${labs.length ? `<p>Practise it now:</p><ul>${labs.map((lab) => `<li><a href="#/lab/${lab.id}">🧪 ${esc(lab.title)}</a> <small>${lab.minutes} min</small></li>`).join("")}</ul>` : ""}
            <div class="row">${nextLesson ? `<a class="btn ${labs.length ? "" : "primary"}" href="#/lesson/${nextLesson.id}">Next lesson: ${esc(nextLesson.title)} →</a>` : ""}<a class="btn" href="#/track/${t.id}">Back to the track</a></div></div>`
        : `<button class="btn primary" data-action="finish">Finish lesson (+50 XP)</button>`;
    }
  };
  renderFoot();

  // Each lesson view gets fresh listeners on a fresh container.
  const root = app;
  on(root, "click", '[data-action="continue"]', () => {
    const cur = (getState().lessons[id] || {}).part || 0;
    const unanswered = root.querySelector(`.part[data-part="${cur}"] .check:not(.answered)`);
    if (unanswered) {
      toast("Answer the check question first.");
      unanswered.scrollIntoView({ behavior: "smooth", block: "center" });
      unanswered.querySelector(".option").focus();
      return;
    }
    update((s) => { s.lessons[id].part = cur + 1; s.lessons[id].at = Date.now(); });
    document.getElementById("parts").insertAdjacentHTML("beforeend", partHtml(parts[cur + 1], cur + 1));
    document.getElementById("part-no").textContent = String(cur + 2);
    renderFoot();
    const sec = root.querySelector(`.part[data-part="${cur + 1}"]`);
    sec.scrollIntoView({ behavior: "smooth", block: "start" });
    const h = sec.querySelector("h2");
    if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  });
  on(root, "click", '[data-action="finish"]', () => {
    const unanswered = root.querySelector(".check:not(.answered)");
    if (unanswered) { toast("Answer the check question first."); unanswered.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    update((s) => { s.lessons[id].done = true; s.lessons[id].at = Date.now(); });
    addCards(id, parts);
    award(`lesson:${id}`, 50);
    renderFoot();
  });
  bindBlockActions(root, { lessonId: id, lessonTitle: l.title });
}

export function bindBlockActions(root, ctx) {
  on(root, "click", '[data-action="answer"]', (e, btn) => {
    const box = btn.closest(".check");
    const correct = btn.dataset.correct === "1";
    const first = !box.classList.contains("answered");
    box.classList.add("answered");
    btn.classList.add(correct ? "right" : "wrong");
    btn.setAttribute("aria-pressed", "true");
    const fb = box.querySelector(".feedback");
    fb.textContent = correct ? "✓ Correct." : "✗ Not quite. Try another option, and read why below.";
    box.querySelector(".why").hidden = false;
    if (correct) {
      box.querySelectorAll(".option").forEach((o) => { o.disabled = true; if (o.dataset.correct === "1") o.classList.add("right"); });
      if (first && ctx.lessonId) award(`check:${ctx.lessonId}:${box.dataset.check}`, 10);
    }
  });
  on(root, "click", '[data-action="reveal-predict"]', (e, btn) => {
    const box = btn.closest(".predict");
    box.querySelector(".answer").hidden = false;
    btn.hidden = true;
  });
  on(root, "click", '[data-action="explain-model"]', (e, btn) => {
    const box = btn.closest(".explain");
    box.querySelector(".model").hidden = false;
    if (ctx.lessonId && box.querySelector("textarea").value.trim().length >= 20) award(`explain:${ctx.lessonId}`, 15);
  });
  on(root, "click", '[data-action="explain-ai"]', async (e, btn) => {
    const box = btn.closest(".explain");
    const answer = box.querySelector("textarea").value.trim();
    const out = box.querySelector(".ai-out");
    if (answer.length < 20) { out.innerHTML = `<p class="hint">Write at least a couple of sentences first.</p>`; return; }
    if (!aiReady(session.me)) { out.innerHTML = `<p class="hint">${NOT_SET_UP} ${setupLink()}</p>`; return; }
    btn.disabled = true;
    out.innerHTML = `<p class="muted">The tutor is reading your answer…</p>`;
    try {
      const text = await ask("feedback", {
        lesson: ctx.lessonTitle,
        prompt: box.querySelector("template.prompt").innerHTML,
        model: box.querySelector("template.modeltext").innerHTML,
        answer,
      });
      out.innerHTML = `<div class="callout analogy"><p class="label">Tutor feedback</p>${md(text)}</div>`;
      if (ctx.lessonId) award(`explain:${ctx.lessonId}`, 15);
    } catch (err) {
      out.innerHTML = `<p class="error">${esc(err.message)}</p>`;
    } finally {
      btn.disabled = false;
    }
  });
  on(root, "click", '[data-action="run-dax"]', (e, btn) => {
    const box = btn.closest(".dax");
    box.querySelector(".dax-out").innerHTML = runDefinitions(box.querySelector("code").textContent, box.dataset.by, box.dataset.filter);
  });
  on(root, "click", '[data-action="open-sandbox"]', (e, btn) => {
    const box = btn.closest(".dax");
    update((s) => { s.sandbox = { code: box.querySelector("code").textContent, by: box.dataset.by, filter: box.dataset.filter, at: Date.now() }; });
    location.hash = "#/sandbox";
  });
}

// ------------------------------------------------------------------------------------------- review

const INTERVALS = [0, 1, 3, 7, 16, 35, 90]; // days per Leitner box

function addCards(lessonId, parts) {
  update((s) => {
    for (const p of parts) for (const b of p.blocks) if (b.type === "cards") {
      for (const c of b.cards) {
        const id = `${lessonId}:${hashId(c.q)}`;
        if (!s.cards[id]) s.cards[id] = { box: 0, due: Date.now(), at: Date.now(), lesson: lessonId };
      }
    }
  });
}

function dueCards() {
  const now = Date.now();
  return Object.entries(getState().cards).filter(([, c]) => (c.due || 0) <= now).map(([id]) => id);
}

async function cardText(id) {
  const [lessonId, h] = id.split(":");
  const parts = parseLesson(await loadLesson(lessonId));
  for (const p of parts) for (const b of p.blocks) if (b.type === "cards") {
    const c = b.cards.find((x) => hashId(x.q) === h);
    if (c) return { ...c, lesson: lessonById(lessonId) };
  }
  return null;
}

async function viewReview() {
  setTitle("Review");
  const queue = shuffle(dueCards());
  const total = Object.keys(getState().cards).length;
  if (!queue.length) {
    const nextDue = Object.values(getState().cards).map((c) => c.due).sort((a, b) => a - b)[0];
    app.innerHTML = `<h1>Review</h1>
      <p class="lead">${total ? "No cards due right now. 🎉" : "Your deck is empty. Finish a lesson to add its flashcards."}</p>
      ${nextDue ? `<p class="muted">Next card due ${esc(new Date(nextDue).toLocaleString())}. ${total} cards in your deck.</p>` : ""}
      <p><a class="btn" href="#/">Back home</a></p>`;
    return;
  }
  let i = 0;
  let card = null;
  const show = async () => {
    if (i >= queue.length) {
      app.innerHTML = `<h1>Review done ✓</h1><p class="lead">${queue.length} card${queue.length > 1 ? "s" : ""} reviewed. Spaced repetition will bring them back just before you forget them.</p><p><a class="btn primary" href="#/">Back home</a></p>`;
      renderHeader();
      return;
    }
    card = await cardText(queue[i]);
    if (!card) { i++; return show(); }
    app.innerHTML = `<h1>Review</h1><p class="muted">Card ${i + 1} of ${queue.length} · from “${esc(card.lesson ? card.lesson.title : "")}”</p>
      <div class="card flashcard"><p class="q">${esc(card.q)}</p>
        <div class="a" hidden><hr><p>${esc(card.a)}</p></div></div>
      <div class="row" id="review-actions"><button class="btn primary" data-action="show-answer">Show answer</button></div>
      <p class="muted small">Answer in your head (or out loud) before you look.</p>`;
    app.querySelector('[data-action="show-answer"]').focus();
  };
  on(app, "click", '[data-action="show-answer"]', () => {
    app.querySelector(".flashcard .a").hidden = false;
    document.getElementById("review-actions").innerHTML = `<button class="btn" data-action="grade" data-ok="0">I forgot</button><button class="btn primary" data-action="grade" data-ok="1">I knew it</button>`;
    app.querySelector('[data-action="grade"][data-ok="1"]').focus();
  });
  on(app, "click", '[data-action="grade"]', (e, btn) => {
    const id = queue[i];
    const ok = btn.dataset.ok === "1";
    update((s) => {
      const c = s.cards[id];
      c.box = ok ? Math.min(INTERVALS.length - 1, (c.box || 0) + 1) : 0;
      c.due = ok ? Date.now() + INTERVALS[c.box] * 86400000 : Date.now() + 10 * 60000;
      c.at = Date.now();
    });
    award(`review:${id}:${dayKey()}`, 2);
    i++;
    show();
  });
  await show();
}

// --------------------------------------------------------------------------------------------- exam

async function viewExam(trackId) {
  const t = trackById(trackId);
  if (!t) throw new Error("Unknown track");
  setTitle(`${t.title} exam`);
  const pool = (EXAM_QUESTIONS[trackId] || []).map((q) => ({ q: q.q, options: q.options.map((o, i) => ({ text: o, correct: i === q.answer })), why: q.why }));
  for (const l of t.lessons) {
    for (const p of parseLesson(await loadLesson(l.id))) for (const b of p.blocks) if (b.type === "check") pool.push({ q: b.q, options: b.options, why: b.why });
  }
  const qs = shuffle(pool).slice(0, 10);
  app.innerHTML = `<p class="crumbs"><a href="#/">Home</a> › <a href="#/track/${t.id}">${esc(t.title)}</a> › Exam</p>
    <h1>${esc(t.title)}: exam</h1>
    <p class="lead">${qs.length} questions, one best answer each. 80% to pass. Answers are revealed at the end.</p>
    <form id="exam">${qs.map((q, n) => `<fieldset class="block exam-q" data-n="${n}"><legend>Question ${n + 1}</legend><p class="q">${md(q.q).replace(/^<p>|<\/p>$/g, "")}</p>
      ${shuffle(q.options.map((o, i) => ({ ...o, i }))).map((o) => `<label class="radio"><input type="radio" name="q${n}" value="${o.i}"> <span>${md(o.text).replace(/^<p>|<\/p>$/g, "")}</span></label>`).join("")}
      <div class="why" hidden></div></fieldset>`).join("")}
      <div class="row"><button class="btn primary" type="submit">Submit answers</button></div>
      <div id="exam-result" aria-live="polite"></div></form>`;
  const form = document.getElementById("exam");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let right = 0;
    qs.forEach((q, n) => {
      const sel = form.querySelector(`input[name="q${n}"]:checked`);
      const ok = sel && q.options[Number(sel.value)].correct;
      if (ok) right++;
      const fs = form.querySelector(`.exam-q[data-n="${n}"]`);
      fs.classList.add(ok ? "ok" : "ko");
      const correct = q.options.find((o) => o.correct);
      const why = fs.querySelector(".why");
      why.hidden = false;
      why.innerHTML = `<p><b>${ok ? "✓ Correct." : "✗ Correct answer:"}</b> ${ok ? "" : md(correct.text).replace(/^<p>|<\/p>$/g, "")}</p>${md(q.why || "")}`;
      fs.querySelectorAll("input").forEach((i) => { i.disabled = true; });
    });
    const pct = Math.round((100 * right) / qs.length);
    const passed = pct >= 80;
    update((s) => {
      const o = s.exams[trackId] || { best: 0, passed: false };
      s.exams[trackId] = { best: Math.max(o.best || 0, pct), passed: !!(o.passed || passed), at: Date.now() };
    });
    if (passed) award(`exam:${trackId}`, 100);
    form.querySelector('button[type="submit"]').disabled = true;
    document.getElementById("exam-result").innerHTML = `<div class="callout ${passed ? "key" : "mistake"}"><p class="label">${passed ? "Passed" : "Not yet"}</p>
      <p>You scored <b>${pct}%</b> (${right}/${qs.length}). ${passed ? "Well done." : "Re-read the explanations above, review the lessons, and retake it: the questions are drawn again."}</p>
      <p><a class="btn" href="#/exam/${trackId}" data-action="retake">Retake</a> <a class="btn" href="#/track/${trackId}">Back to the track</a></p></div>`;
    document.getElementById("exam-result").scrollIntoView({ behavior: "smooth" });
  });
  on(app, "click", '[data-action="retake"]', (e) => { e.preventDefault(); route(); });
}

// ------------------------------------------------------------------------------------------ sandbox

const DEFAULT_SANDBOX = `// One definition per line (indent the continuation lines of long formulas).
Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]
Total Sales = SUM(Sales[Amount])
Orders = DISTINCTCOUNT(Sales[OrderID])
Sales LY = CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date]))
YoY % = DIVIDE([Total Sales] - [Sales LY], [Sales LY])
`;
const AXES = ["", "Date[Year]", "Date[Quarter]", "Date[Month]", "Date[YearMonth]", "Product[Category]", "Product[Product]", "Product[Color]", "Customer[City]", "Customer[Segment]", "Customer[Customer]"];

function viewSandbox() {
  setTitle("DAX sandbox");
  const sb = getState().sandbox || {};
  const model = getModel();
  const engine = new Engine(model);
  app.innerHTML = `<h1>DAX sandbox</h1>
    <p class="lead">Write measures and calculated columns against the Velo Tunis model and see them in a matrix or a chart, the way Power BI evaluates them.</p>
    <div class="sandbox">
      <div class="editor-pane">
        <label for="sb-code" class="label">Definitions</label>
        <textarea id="sb-code" class="code-input" spellcheck="false" rows="14">${esc(sb.code || DEFAULT_SANDBOX)}</textarea>
        <div class="row controls">
          <label>Rows <select id="sb-by">${AXES.map((a) => `<option value="${esc(a)}"${a === (sb.by ?? "Date[Year]") ? " selected" : ""}>${a ? esc(a) : "(none: total only)"}</option>`).join("")}</select></label>
          <label>Filter <select id="sb-filter-col">${AXES.map((a) => `<option value="${esc(a)}"${sb.filter && sb.filter.startsWith(a + ":") && a ? " selected" : ""}>${a ? esc(a) : "(no filter)"}</option>`).join("")}</select></label>
          <label>= <select id="sb-filter-val"></select></label>
          <label>Visual <select id="sb-visual">${["matrix", "bar", "column", "line", "pie", "card"].map((v) => `<option${v === (sb.visual || "matrix") ? " selected" : ""}>${v}</option>`).join("")}</select></label>
          <button class="btn primary" data-action="sb-run">Run ▶ <small>(Ctrl+Enter)</small></button>
          <button class="btn" data-action="sb-reset">Reset example</button>
        </div>
        <div id="sb-out" aria-live="polite"></div>
      </div>
      <aside class="model-pane">
        <h2>Model</h2>
        ${Object.keys(model.tables).map((t) => `<details><summary><b>${esc(t)}</b> <small>${model.tables[t].length} rows</small></summary>
          <ul class="cols">${engine.columns(t).map((c) => `<li><code>${esc(t)}[${esc(c)}]</code></li>`).join("")}</ul>
          <button class="btn small" data-action="sb-preview" data-table="${esc(t)}">Preview rows</button></details>`).join("")}
        <p class="small muted">Relationships (many → one, single direction): Sales[ProductKey] → Product, Sales[CustomerKey] → Customer, Sales[OrderDate] → 'Date'[Date]. 'Date' is marked as the date table.</p>
        <details><summary>Functions available (${SUPPORTED_FUNCTIONS.length})</summary><p class="small">${SUPPORTED_FUNCTIONS.map(esc).join(", ")}</p></details>
      </aside>
    </div>`;

  const code = document.getElementById("sb-code");
  const fcol = document.getElementById("sb-filter-col");
  const fval = document.getElementById("sb-filter-val");
  const fillValues = () => {
    const c = parseColRef(fcol.value);
    const cur = sb.filter && sb.filter.split(":").slice(1).join(":");
    fval.innerHTML = c ? engine.distinctValues(c.table, c.col).map((v) => `<option${String(v) === cur ? " selected" : ""}>${esc(v)}</option>`).join("") : "";
    fval.disabled = !c;
  };
  fillValues();
  const run = () => {
    const by = document.getElementById("sb-by").value;
    const filter = fcol.value ? `${fcol.value}:${fval.value}` : "";
    const visual = document.getElementById("sb-visual").value;
    update((s) => { s.sandbox = { code: code.value, by, filter, visual, at: Date.now() }; });
    const out = document.getElementById("sb-out");
    if (visual === "matrix") { out.innerHTML = runDefinitions(code.value, by, filter); return; }
    const { engine: e2, errors, defined } = buildEngine(model, splitDefinitions(code.value));
    if (errors.length) { out.innerHTML = runDefinitions(code.value, by, filter); return; }
    const measures = defined.filter((d) => d.kind === "measure").map((d) => d.name);
    if (!measures.length) { out.innerHTML = `<p class="muted">Define at least one measure to draw a chart. The chart uses the first one.</p>`; return; }
    const filters = [];
    if (filter) { const c = parseColRef(fcol.value); const raw = fval.value; filters.push(Engine.colFilter(c.table, c.col, /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw)); }
    try {
      const res = e2.matrix({ rows: visual === "card" ? null : parseColRef(by), measures: [measures[0]], filters });
      out.innerHTML = chartSvg(visual, res.rows, measures[0], res.total);
    } catch (err) {
      out.innerHTML = `<div class="error" role="alert">${esc(err.message)}</div>`;
    }
  };
  on(app, "click", '[data-action="sb-run"]', run);
  on(app, "click", '[data-action="sb-reset"]', () => { code.value = DEFAULT_SANDBOX; run(); });
  on(app, "click", '[data-action="sb-preview"]', (e, btn) => {
    const { engine: e2 } = buildEngine(model, splitDefinitions(code.value));
    document.getElementById("sb-out").innerHTML = tablePreviewHtml(e2, btn.dataset.table, [], 15);
  });
  fcol.addEventListener("change", fillValues);
  code.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); }
    if (e.key === "Tab" && !e.shiftKey && !e.ctrlKey) { insertIndent(e, code); }
  });
  run();
}

// Tab inserts 4 spaces in code editors; Escape then Tab leaves the editor (keyboard users are never trapped).
export function insertIndent(e, ta) {
  if (ta.dataset.escaped === "1") { ta.dataset.escaped = ""; return; }
  e.preventDefault();
  const { selectionStart: s, selectionEnd: en } = ta;
  ta.value = ta.value.slice(0, s) + "    " + ta.value.slice(en);
  ta.selectionStart = ta.selectionEnd = s + 4;
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && e.target.matches && e.target.matches("textarea.code-input")) e.target.dataset.escaped = "1"; });

// ----------------------------------------------------------------------------------------- progress

function badgeStats() {
  const s = getState();
  const st = streaks(s);
  const passed = LABS.filter((l) => s.labs[l.id] && s.labs[l.id].passed);
  const byKind = { dax: 0, pq: 0, model: 0, classify: 0, visual: 0 };
  passed.forEach((l) => { byKind[l.kind] = (byKind[l.kind] || 0) + 1; });
  return {
    lessonsDone: Object.values(s.lessons).filter((l) => l.done).length,
    labsDone: passed.length,
    labsByKind: byKind,
    labIds: new Set(passed.map((l) => l.id)),
    bestStreak: st.best,
    reviews: Object.keys(s.awards).filter((k) => k.startsWith("review:")).length,
    examsPassed: Object.values(s.exams).filter((e) => e.passed).length,
  };
}

// Any popup closes on Escape (native) and on a click outside its box.
export function lightDismiss(dlg) {
  dlg.addEventListener("click", (e) => {
    if (e.target !== dlg) return; // clicks inside the content land on its children
    const r = dlg.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) dlg.close();
  });
}

export function openAiSettings() {
  const me = session.me;
  if (!me || !me.ai) { toast("AI settings need the site's server."); return; }
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  const opener = document.activeElement;
  const app = document.createElement("dialog");
  app.className = "popup ai-settings";
  app.setAttribute("aria-labelledby", "ai-settings-title");
  document.body.appendChild(app);
  lightDismiss(app);
  app.addEventListener("click", (e) => { if (e.target.closest('[data-action="close"]')) app.close(); });
  app.addEventListener("close", () => { app.remove(); if (opener && opener.isConnected) opener.focus(); });
  const providers = me.ai.providers;
  let s = getAiSettings();
  if (!providers.some((p) => p.id === s.provider)) s.provider = providers[0].id;
  let models = [];
  const prov = () => providers.find((p) => p.id === s.provider);
  const modelOptions = () => {
    const list = models.length ? models : (s.model ? [{ id: s.model, label: s.model }] : []);
    if (!list.length) return `<option value="">Load the models first</option>`;
    return list.map((m) => `<option value="${esc(m.id)}"${m.id === s.model ? " selected" : ""}>${esc(m.label === m.id ? m.id : `${m.label} (${m.id})`)}</option>`).join("");
  };
  const draw = () => {
    const p = prov();
    app.innerHTML = `<div class="popup-head"><h2 id="ai-settings-title">AI tutor settings</h2><button class="btn small" data-action="close" aria-label="Close">✕</button></div>
      <section class="settings">
        <p>The tutor answers questions, gives feedback on your explanations and nudges you in labs. It runs on a free model from
          Google Gemini or Groq, with your own free API key.</p>
        <form id="ai-form" novalidate>
          <label for="ai-provider">Provider</label>
          <select id="ai-provider" name="provider">${providers.map((x) => `<option value="${esc(x.id)}"${x.id === s.provider ? " selected" : ""}>${esc(x.label)} (free tier)</option>`).join("")}</select>

          <label for="ai-key">API key</label>
          <div class="pw">
            <input id="ai-key" name="key" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(s.key)}" placeholder="${p.siteKey ? "Optional: the site already has a key" : "Paste your key"}">
            <button type="button" class="eye" data-action="toggle-key" aria-label="Show key" aria-pressed="false">
              <svg class="open" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>
              <svg class="shut" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 3l18 18" stroke="currentColor" stroke-width="1.8"/></svg>
            </button>
          </div>
          <p class="small muted">Get a free key at <a href="${esc(p.keyUrl)}" target="_blank" rel="noopener noreferrer">${esc(new URL(p.keyUrl).host)}</a>.
            ${p.siteKey ? "The site owner set a default key, so you can leave this empty." : ""}
            Your key stays in this browser. It is sent through this site only to ${esc(p.label)}, and never saved to GitHub.</p>

          <label for="ai-model">Model</label>
          <div class="row">
            <select id="ai-model" name="model">${modelOptions()}</select>
            <button type="button" class="btn" data-action="load-models">Load models</button>
          </div>
          <p class="small muted">Suggested: <code>${esc(p.defaultModel)}</code>. Free tiers have per-minute limits; if one model is busy, pick another.</p>

          <div class="row actions">
            <button class="btn primary" type="submit">Save</button>
            <button class="btn" type="button" data-action="test-ai">Save and test</button>
            <button class="btn" type="button" data-action="clear-ai">Remove my key</button>
          </div>
          <div class="ai-status" role="status" aria-live="polite"></div>
        </form>
      </section>`;
  };
  const status = (html, cls = "") => { const el = app.querySelector(".ai-status"); el.className = `ai-status ${cls}`; el.innerHTML = html; };
  const read = () => {
    const f = app.querySelector("#ai-form");
    s = { provider: f.provider.value, key: f.key.value.trim(), model: f.model.value };
  };
  draw();
  app.showModal();
  app.querySelector("#ai-key").focus();

  on(app, "change", "#ai-provider", () => {
    read();
    const saved = getAiSettings();
    const same = s.provider === saved.provider;
    s.key = same ? saved.key : "";
    s.model = same ? saved.model : "";
    models = [];
    draw();
  });
  on(app, "click", '[data-action="toggle-key"]', (e, btn) => {
    const input = app.querySelector("#ai-key");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.setAttribute("aria-pressed", String(show));
    btn.setAttribute("aria-label", show ? "Hide key" : "Show key");
  });
  on(app, "click", '[data-action="load-models"]', async (e, btn) => {
    read();
    btn.disabled = true;
    status("Loading models…");
    try {
      const r = await fetch("/api/models", { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ provider: s.provider, key: s.key }) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || `Couldn't load the models (HTTP ${r.status}).`);
      models = body.models || [];
      if (!models.length) throw new Error("No chat models are available for this key.");
      if (!models.some((m) => m.id === s.model)) s.model = (models.find((m) => m.id === prov().defaultModel) || models[0]).id;
      draw();
      status(`${models.length} models loaded. Choose one, then Save.`, "ok");
    } catch (err) {
      status(esc(err.message), "error");
    } finally {
      const b = app.querySelector('[data-action="load-models"]');
      if (b) b.disabled = false;
    }
  });
  on(app, "submit", "#ai-form", (e) => {
    e.preventDefault();
    read();
    saveAiSettings(s);
    status(aiReady(session.me) ? "Saved. The tutor will use these settings." : "Saved, but the tutor still needs an API key.", aiReady(session.me) ? "ok" : "");
  });
  on(app, "click", '[data-action="test-ai"]', async (e, btn) => {
    read();
    saveAiSettings(s);
    if (!aiReady(session.me)) { status("Add an API key first.", "error"); return; }
    btn.disabled = true;
    status("Asking the model a test question…");
    try {
      const text = await ask("tutor", { page: "Settings", messages: [{ role: "user", content: "In one short sentence, what is a DAX measure?" }] });
      status(`<b>It works.</b> ${md(text)}`, "ok");
    } catch (err) {
      status(esc(err.message), "error");
    } finally {
      btn.disabled = false;
    }
  });
  on(app, "click", '[data-action="clear-ai"]', () => {
    clearAiSettings();
    s = getAiSettings();
    models = [];
    draw();
    status("Your key was removed from this browser.", "ok");
  });
}

function viewProgress() {
  setTitle("Progress");
  const s = getState();
  const stats = badgeStats();
  const sync = getSyncStatus();
  const recent = Object.entries(s.awards).sort((a, b) => b[1].at - a[1].at).slice(0, 12);
  const label = (k) => {
    const [kind, id] = k.split(":");
    if (kind === "lesson") return `Finished “${(lessonById(id) || {}).title || id}”`;
    if (kind === "lab") return `Passed lab “${(LABS.find((l) => l.id === id) || {}).title || id}”`;
    if (kind === "exam") return `Passed the ${(trackById(id) || {}).title || id} exam`;
    if (kind === "check") return `Check question in “${(lessonById(id) || {}).title || id}”`;
    if (kind === "explain") return `Explanation in “${(lessonById(id) || {}).title || id}”`;
    if (kind === "review") return "Flashcard review";
    return k;
  };
  app.innerHTML = `<h1>Progress</h1>
    <div class="stats">
      <div class="stat"><b>${stats.lessonsDone}/${allLessons().length}</b><span>lessons</span></div>
      <div class="stat"><b>${stats.labsDone}/${LABS.length}</b><span>labs</span></div>
      <div class="stat"><b>${stats.examsPassed}/${TRACKS.length}</b><span>exams passed</span></div>
      <div class="stat"><b>${stats.reviews}</b><span>card reviews</span></div>
    </div>
    <h2>Badges</h2>
    <ul class="badges">${BADGES.map((b) => { const got = b.test(stats); return `<li class="${got ? "got" : ""}"><span aria-hidden="true">${b.icon}</span> ${esc(b.title)} <small>${got ? "earned" : "not yet"}</small></li>`; }).join("")}</ul>
    <h2>Recent XP</h2>
    <ul class="xp-log">${recent.map(([k, a]) => `<li><span>${esc(label(k))}</span><span>+${a.xp} XP · ${esc(new Date(a.at).toLocaleDateString())}</span></li>`).join("") || "<li>Nothing yet.</li>"}</ul>
    <h2>Saving and account</h2>
    <p><span class="sync-dot ${esc(sync.mode)}" aria-hidden="true"></span> ${esc(sync.text)}</p>
    <div class="row">
      ${sync.mode !== "local" ? `<button class="btn" data-action="sync-now">Sync now</button>` : ""}
      <button class="btn" data-action="export">Export progress (JSON)</button>
      <label class="btn">Import progress <input type="file" accept="application/json" data-action="import" hidden></label>
      <button class="btn danger" data-action="reset">Reset progress…</button>
      <button class="btn" data-action="logout">Log out</button>
    </div>
    <p class="small muted">Import merges with your current progress. Reset clears every device at its next sync; the Gist keeps old revisions, so nothing is lost for good.</p>`;
  on(app, "click", '[data-action="sync-now"]', async () => { await startSync(); await pushNow(); route(); });
  on(app, "click", '[data-action="export"]', () => {
    const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `powerbi-academy-progress-${dayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  app.querySelector('[data-action="import"]').addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { importProgress(await f.text()); toast("Progress imported and merged."); route(); } catch (err) { toast(`Import failed: ${err.message}`); }
  });
  on(app, "click", '[data-action="reset"]', (e, btn) => {
    if (btn.dataset.confirm !== "1") {
      btn.dataset.confirm = "1";
      btn.textContent = "Click again to erase all progress";
      return;
    }
    resetProgress();
    toast("Progress reset.");
    location.hash = "#/";
  });
  on(app, "click", '[data-action="logout"]', async () => {
    await pushNow();
    await fetch("/api/logout", { method: "POST", credentials: "same-origin" });
    location.href = "/login.html";
  });
}

// ------------------------------------------------------------------------------------------- tutor

export async function ask(mode, payload) {
  const r = await fetch("/api/ask", {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ mode, ...payload, ...getAiSettings() }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error || `The tutor is unavailable (HTTP ${r.status}).`);
  return body.text;
}

const NOT_SET_UP = "The AI tutor needs a free API key first.";
const setupLink = () => `<button class="link" data-action="open-ai-settings">Open AI settings</button> to add a free Gemini or Groq key.`;

function setupTutor() {
  if (!session.me || !session.me.ai) return; // static preview without the server
  const btn = document.createElement("button");
  btn.className = "btn primary tutor-fab";
  btn.textContent = "Ask the tutor";
  btn.setAttribute("aria-haspopup", "dialog");
  document.body.appendChild(btn);
  const dlg = document.createElement("dialog");
  dlg.className = "tutor";
  dlg.setAttribute("aria-label", "AI tutor");
  dlg.innerHTML = `<div class="tutor-head"><h2>AI tutor</h2><span class="spacer"></span><button class="btn small" data-action="open-ai-settings">Settings</button><button class="btn small" data-action="close" aria-label="Close">✕</button></div>
    <div class="msgs" aria-live="polite"><p class="muted">Ask about anything in Power BI: DAX, Power Query, modeling, visuals or the service. The tutor knows which page you are on, and gives hints for labs rather than full answers.</p></div>
    <form class="tutor-form"><label class="sr-only" for="tutor-q">Your question</label><textarea id="tutor-q" rows="2" placeholder="Why does my measure show the same value on every row?"></textarea><button class="btn primary">Send</button></form>`;
  document.body.appendChild(dlg);
  lightDismiss(dlg);
  const history = [];
  btn.addEventListener("click", () => { dlg.showModal(); dlg.querySelector("textarea").focus(); });
  dlg.addEventListener("click", (e) => { if (e.target.closest('[data-action="close"]')) dlg.close(); });
  dlg.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const ta = dlg.querySelector("textarea");
    const q = ta.value.trim();
    if (!q) return;
    if (!aiReady(session.me)) {
      dlg.querySelector(".msgs").insertAdjacentHTML("beforeend", `<div class="msg bot">${NOT_SET_UP} <button class="link" data-action="open-ai-settings">Open AI settings</button> to add a free Gemini or Groq key.</div>`);
      return;
    }
    ta.value = "";
    const msgs = dlg.querySelector(".msgs");
    msgs.insertAdjacentHTML("beforeend", `<div class="msg me">${esc(q)}</div>`);
    history.push({ role: "user", content: q });
    const pending = document.createElement("div");
    pending.className = "msg bot muted";
    pending.textContent = "Thinking…";
    msgs.appendChild(pending);
    msgs.scrollTop = msgs.scrollHeight;
    try {
      const text = await ask("tutor", { page: document.title, messages: history.slice(-12) });
      history.push({ role: "assistant", content: text });
      pending.className = "msg bot";
      pending.innerHTML = md(text);
    } catch (err) {
      history.pop(); // keep the conversation valid: drop the unanswered question
      pending.className = "msg bot error";
      pending.textContent = err.message;
    }
    msgs.scrollTop = msgs.scrollHeight;
  });
}

// --------------------------------------------------------------------------------------------- boot

async function boot() {
  try {
    const r = await fetch("/api/me", { credentials: "same-origin" });
    if (r.status === 401) { location.href = `/login.html?next=${encodeURIComponent(location.pathname + location.hash)}`; return; }
    if (r.ok) session.me = await r.json();
  } catch { /* offline or static preview: run without server features */ }
  onChange(renderHeader);
  renderHeader();
  document.addEventListener("click", (e) => { if (e.target.closest('[data-action="open-ai-settings"]')) { e.preventDefault(); openAiSettings(); } });
  window.addEventListener("hashchange", route);
  await route();
  setupTutor();
  if (session.me && session.me.sync) startSync();
}

boot();
