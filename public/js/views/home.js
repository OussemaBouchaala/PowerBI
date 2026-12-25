// The roadmap: what to do next, then every stage with its lessons, labs and exam.

import { esc } from "../render.js";
import { icon } from "../ui.js";
import { COURSE, MOCK, TRACKS } from "../curriculum.js";
import { dueCards, isDone, nextStep, progressOf, trackOf } from "../course.js";
import { getState } from "../store.js";

const KIND = { lesson: "Lesson", lab: "Lab", exam: "Exam" };
/** The way on to the next step: a button and the step's name. */
export const nextLink = (s) => `<a class="btn primary big" href="${s.href}">Next ${s.kind} ${icon("next")}</a> <span>${esc(s.title)}</span>`;
const hours = (minutes) => (minutes < 90 ? `${minutes} min` : `${Math.round(minutes / 60)} h`);
const bar = ({ done, total }, label) => `<progress max="${total}" value="${done}" aria-label="${esc(label)}: ${done} of ${total} steps done"></progress>`;

export default function home(el, trackId) {
  const state = getState(), next = nextStep(state), all = progressOf(state), due = dueCards(state).length, open = trackId || next?.track, stage = TRACKS.findIndex((t) => t.id === next?.track);
  const step = (s) => {
    const done = isDone(state, s), now = s.id === next?.id;
    return `<li class="${s.kind}${done ? " done" : ""}${now ? " now" : ""}"><a href="${s.href}"${now ? ' aria-current="step"' : ""}>${icon(done ? "check" : s.kind)}<span>${esc(s.title)}</span><small>${done ? `<span class="sr">Done.</span> ` : ""}<i>${KIND[s.kind]}, </i>${s.minutes} min</small></a></li>`;
  };
  el.innerHTML = `<section class="next">${next ? `<p class="label">${all.done ? `Stage ${stage + 1} of ${TRACKS.length}: ${esc(trackOf(next.track).title)}` : "Start here"}</p>
      <h1>${esc(next.title)}</h1>${all.done ? "" : `<p class="lead">Learn Power BI by doing: Power Query, modeling, DAX, visuals and the service, on one bike shop's data. Everything you write runs in your browser.</p>`}
      <p class="row"><a class="btn primary big" href="${next.href}">${all.done ? "Continue" : "Start"} ${icon("next")}</a>` : `<p class="label">Course complete</p><h1>You did every step</h1><p class="row"><a class="btn primary big" href="#/exam/${MOCK.id}">Take the mock exam ${icon("next")}</a>`}
      ${due ? `<a class="btn big" href="#/review">Review ${due} card${due > 1 ? "s" : ""}</a>` : ""}${next ? `<span class="muted">${KIND[next.kind]}, ${next.minutes} min</span>` : ""}</p>
      ${bar(all, "Course")}<p class="muted small">${all.done} of ${all.total} steps done${all.minutes ? `, about ${hours(all.minutes)} left` : ""}</p></section>
    <h2>Roadmap</h2><ol class="stages">${TRACKS.map((t, i) => {
      const steps = COURSE.filter((s) => s.track === t.id), p = progressOf(state, steps);
      return `<li id="stage-${t.id}"><details${t.id === open ? " open" : ""}><summary><span class="number${p.done === p.total ? " full" : ""}">${p.done === p.total ? icon("check") : i + 1}</span><span><b>${esc(t.title)}</b><small>${esc(t.summary)}</small></span><span class="count">${p.done}/${p.total}${bar(p, t.title)}</span></summary><ul class="path">${steps.map(step).join("")}</ul></details></li>`;
    }).join("")}
    <li><a class="goal" href="#/exam/${MOCK.id}"><span class="number${state.exams[MOCK.id]?.passed ? " full" : ""}">${icon("flag")}</span><span><b>${MOCK.title}</b><small>40 questions from every stage, weighted like the real exam${state.exams[MOCK.id] ? `. Your best: ${state.exams[MOCK.id].best}%` : ""}</small></span>${icon("next")}</a></li></ol>`;
  if (trackId) requestAnimationFrame(() => el.querySelector(`#stage-${trackId}`)?.scrollIntoView());
  return "Roadmap";
}
