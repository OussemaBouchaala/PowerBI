// Exams: one question at a time, answers explained at the end. A running exam survives a reload.

import { esc, inline, parseQuestions } from "../render.js";
import { confirmed, icon, on } from "../ui.js";
import { MOCK, TRACKS } from "../curriculum.js";
import { lessonOf, nextStep, shuffle, trackOf } from "../course.js";
import { award, getState, loadText, update } from "../store.js";

const KEY = "pbi-exam", PASS = 80;
const pool = async (track) => parseQuestions(await loadText(`exams/${track}`)).map((q) => ({ ...q, track, options: shuffle(q.options) }));

export default async function examView(el, id) {
  const mock = id === MOCK.id, track = trackOf(id);
  if (!mock && !track) return null;
  const title = mock ? MOCK.title : `${track.title}: exam`, best = getState().exams[id];
  let run = null;
  try { run = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* none */ }
  const keep = () => sessionStorage.setItem(KEY, JSON.stringify(run));
  const start = async () => {
    const draw = mock ? MOCK.draw : { [id]: 10 }, picked = await Promise.all(Object.entries(draw).map(async ([t, n]) => shuffle(await pool(t)).slice(0, n)));
    run = { id, at: 0, questions: shuffle(picked.flat()), answers: [], flags: [] };
    keep();
    question();
  };

  function intro() {
    const n = mock ? Object.values(MOCK.draw).reduce((a, b) => a + b) : 10;
    el.innerHTML = `<nav class="crumbs"><a href="#/${mock ? "" : `track/${id}`}">${icon("back")} Roadmap</a></nav><h1>${esc(title)}</h1><p class="lead">${n} questions, one best answer each. You pass with ${PASS}%. The explanations come at the end.</p>
      ${mock ? `<p>The questions follow the weights of the real PL-300: prepare, model and visualize count for a little over a quarter each, manage for the rest. The real exam lasts longer and also has case studies and drag-and-drop questions.</p>` : ""}
      ${best ? `<p>Your best score: <b>${best.best}%</b>${best.passed ? ", passed" : ""}.</p>` : ""}<p class="row"><button type="button" class="btn primary big" data-action="start">${best ? "Take it again" : "Start"} ${icon("next")}</button></p>`;
  }
  function question() {
    const { at, questions, answers, flags } = run, q = questions[at], left = questions.length - answers.filter((a) => a >= 0).length;
    el.innerHTML = `<h1 class="small-title">${esc(title)}</h1><progress class="thin" max="${questions.length}" value="${questions.length - left}" aria-label="Questions answered"></progress>
      <form class="exam"><fieldset><legend><span class="muted">Question ${at + 1} of ${questions.length}</span>${inline(q.q)}</legend>${q.options.map((o, i) => `<label class="option"><input type="radio" name="a" value="${i}"${answers[at] === i ? " checked" : ""}> <span>${inline(o.text)}</span></label>`).join("")}</fieldset>
      <p class="row"><button type="button" class="btn" data-go="${at - 1}"${at ? "" : " disabled"}>${icon("back")} Previous</button>${at + 1 < questions.length ? `<button type="button" class="btn primary" data-go="${at + 1}">Next ${icon("next")}</button>` : `<button type="button" class="btn primary" data-action="finish">Finish</button>`}
      <label class="tick"><input type="checkbox" name="flag"${flags[at] ? " checked" : ""}> Come back to this one</label></p></form>
      <p class="numbers">${questions.map((_, i) => `<button type="button" data-go="${i}" class="${answers[i] >= 0 ? "answered" : ""}${flags[i] ? " flagged" : ""}"${i === at ? ' aria-current="true"' : ""} aria-label="Question ${i + 1}${answers[i] >= 0 ? ", answered" : ""}${flags[i] ? ", marked" : ""}">${i + 1}</button>`).join("")}</p><p><button type="button" class="link" data-action="finish">Finish now</button></p>`;
  }
  function result() {
    const { questions, answers } = run, right = questions.map((q, i) => Boolean(q.options[answers[i]]?.correct)), score = (is) => Math.round((100 * is.filter((i) => right[i]).length) / is.length);
    const pct = score([...questions.keys()]), passed = pct >= PASS, next = passed && nextStep(getState(), id), wrong = questions.map((q, i) => ({ q, i })).filter(({ i }) => !right[i]);
    update((s) => { const old = s.exams[id]; s.exams[id] = { best: Math.max(old?.best || 0, pct), passed: Boolean(old?.passed || passed), at: Date.now() }; });
    if (passed) award(`exam:${id}`, mock ? 200 : 100);
    sessionStorage.removeItem(KEY);
    const areas = TRACKS.map((t) => [t, questions.flatMap((q, i) => (q.track === t.id ? [i] : []))]).filter(([, is]) => is.length);
    const entry = ({ q, i }) => { const lesson = lessonOf(q.lesson); return `<li><p class="question">${inline(q.q)}</p><p>${q.options[answers[i]] ? `Your answer: ${inline(q.options[answers[i]].text)}<br>` : "Not answered.<br>"}<b>Right answer: ${inline(q.options.find((o) => o.correct).text)}</b></p><p>${inline(q.why)}${lesson ? ` <a href="#/lesson/${lesson.id}">Read: ${esc(lesson.title)}</a>` : ""}</p></li>`; };
    el.innerHTML = `<h1>${passed ? "Passed" : "Not yet"}: ${pct}%</h1><p class="lead">${right.filter(Boolean).length} of ${questions.length} right. ${passed ? "Well done." : `You need ${PASS}%. Read the explanations, then try again with new questions.`}</p>
      ${mock ? `<ul class="areas">${areas.map(([t, is]) => `<li><span>${esc(t.title)}</span><progress max="100" value="${score(is)}" aria-label="${esc(t.title)}"></progress><b>${score(is)}%</b></li>`).join("")}</ul>` : ""}
      <p class="row">${next ? `<a class="btn primary" href="${next.href}">Next: ${esc(next.title)} ${icon("next")}</a>` : ""}<button type="button" class="btn${passed ? "" : " primary"}" data-action="start">Take it again</button><a href="#/">Roadmap</a></p>
      ${wrong.length ? `<h2>To review</h2><ol class="reviewed">${wrong.map(entry).join("")}</ol>` : ""}${wrong.length < questions.length ? `<details><summary>Questions you got right</summary><ol class="reviewed">${questions.map((q, i) => ({ q, i })).filter(({ i }) => right[i]).map(entry).join("")}</ol></details>` : ""}`;
    run = null;
    scrollTo(0, 0);
  }

  on(el, "click", '[data-action="start"]', start);
  on(el, "click", "[data-go]", (b) => { run.at = Number(b.dataset.go); keep(); question(); el.querySelector("input")?.focus(); });
  on(el, "change", ".exam input", (input) => { if (input.name === "flag") run.flags[run.at] = input.checked; else run.answers[run.at] = Number(input.value); keep(); question(); el.querySelector(input.name === "flag" ? "[name=flag]" : "[name=a]:checked").focus(); });
  on(el, "click", '[data-action="finish"]', async () => {
    const open = run.questions.length - run.answers.filter((a) => a >= 0).length;
    if (!open || await confirmed("Finish the exam?", `${open} question${open > 1 ? "s have" : " has"} no answer and will count as wrong.`, "Finish")) result();
  });
  if (run?.id === id) question(); else intro();
  return title;
}
