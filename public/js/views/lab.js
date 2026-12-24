// A lab: the brief on one side, the workspace, hints and checks on the other.

import { esc, inline, md, parseBrief, parseLesson } from "../render.js";
import { confirmed, icon, on, refresh } from "../ui.js";
import { LABS } from "../labs.js";
import { lessonOf, nextStep } from "../course.js";
import { ask, award, getState, loadText, update } from "../store.js";
import { answerIn, renderBlocks } from "../blocks.js";
import { checkLab } from "../checks.js";
import { getModel } from "../data.js";
import { WORKSPACES } from "../workspaces.js";
import { KIND } from "./home.js";

export default async function labView(el, id) {
  const lab = LABS.find((l) => l.id === id);
  if (!lab) return null;
  const brief = parseBrief(await loadText(`labs/${id}`)), lesson = lessonOf(lab.after), mine = () => getState().labs[id] || {}, fresh = mine().work === undefined;
  const save = (change) => update((s) => { s.labs[id] = { ...s.labs[id], ...change, at: Date.now() }; });
  el.innerHTML = `<nav class="crumbs"><a href="#/lesson/${lesson.id}">${icon("back")} ${esc(lesson.title)}</a></nav><h1>${esc(lab.title)}</h1><p class="muted">Lab, ${lab.minutes} min<span class="passed"></span></p>
    <div class="split"><section class="brief">${brief.intro ? md(brief.intro) : ""}${brief.example ? `<details class="example"${fresh ? " open" : ""}><summary>See it work first</summary><div></div></details>` : ""}<div class="task"></div></section>
    <section class="bench"><div class="workspace"></div><p class="row actions"><button type="button" class="btn primary" data-action="check">Check my work</button>${brief.hints.length ? `<button type="button" class="btn" data-action="hint">Hint</button>` : ""}<button type="button" class="btn" data-action="nudge">Ask the tutor</button>
      <button type="button" class="link" data-action="solution">Show the solution</button><button type="button" class="link" data-action="restart">Start over</button></p>
      <ol class="hints" aria-live="polite"></ol><div class="results" aria-live="polite"></div><div class="solution"></div></section></div>`;
  const $ = (s) => el.querySelector(s), workspace = document.createElement("div");
  for (const [host, text] of [[$(".example div"), brief.example], [$(".task"), brief.steps]]) if (host) for (const part of parseLesson(text)) renderBlocks(host, [...(part.title ? [{ type: "md", text: `## ${part.title}` }] : []), ...part.blocks]);
  $(".workspace").append(workspace);
  const space = WORKSPACES[lab.kind](workspace, lab, mine().work, (work) => save({ work }));
  const state = () => { $(".passed").textContent = mine().passed ? ", passed" : ""; $('[data-action="solution"]').hidden = !mine().checks || Boolean($(".solution").innerHTML); };
  state();

  on(el, "click", '[data-action="check"]', () => {
    const res = checkLab(lab, space.work(), getModel()), next = res.ok && nextStep(getState(), id);
    save({ work: space.work(), checks: (mine().checks || 0) + 1, passed: Boolean(mine().passed || res.ok) });
    if (res.ok) award(`lab:${id}`, mine().solutionShown ? 40 : 100);
    $(".results").innerHTML = `${res.ok ? `<div class="block key"><p class="label">${icon("check")} Lab passed</p>${next ? `<p class="row"><a class="btn primary" href="${next.href}">${KIND[next.kind]}: ${esc(next.title)} ${icon("next")}</a></p>` : ""}</div>` : ""}
      <ul class="checks">${res.results.map((r) => `<li class="${r.ok ? "ok" : "ko"}">${icon(r.ok ? "check" : "close")}<span><b>${esc(r.name)}</b> ${esc(r.message)}</span></li>`).join("")}</ul>`;
    $(".results").scrollIntoView({ block: "nearest", behavior: "smooth" });
    state();
  });
  on(el, "click", '[data-action="hint"]', (btn) => {
    const list = $(".hints"), n = list.children.length;
    list.insertAdjacentHTML("beforeend", `<li>${inline(brief.hints[n])}</li>`);
    btn.disabled = n + 1 === brief.hints.length;
  });
  on(el, "click", '[data-action="nudge"]', (btn) => {
    const failing = checkLab(lab, space.work(), getModel()).results.filter((r) => !r.ok);
    answerIn($(".results"), btn, () => ask("hint", { lab: lab.title, brief: `${brief.intro}\n\n${brief.steps}`, work: space.text(), result: failing.map((r) => `${r.name}: ${r.message}`).join("\n") }));
  });
  on(el, "click", '[data-action="solution"]', async () => {
    if (!mine().passed && !(await confirmed("Show the solution?", "Passing the lab after this gives 40 XP instead of 100.", "Show it"))) return;
    if (!mine().passed) save({ solutionShown: true });
    $(".solution").innerHTML = `<h3>Solution</h3>${space.solution()}`;
    state();
  });
  on(el, "click", '[data-action="restart"]', async () => {
    if (!(await confirmed("Start over?", "Your work in this lab goes back to the starting point. A lab you passed stays passed.", "Start over"))) return;
    save({ work: undefined });
    refresh();
  });
  return lab.title;
}
