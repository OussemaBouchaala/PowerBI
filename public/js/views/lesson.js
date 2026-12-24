// A lesson: parts that open one after the other. Once finished, the whole page is there to read again.

import { cardsOf, esc, parseLesson } from "../render.js";
import { icon, on, toast } from "../ui.js";
import { labsOf } from "../curriculum.js";
import { lessonOf, nextStep, syncCards, trackOf } from "../course.js";
import { award, getState, loadText, update } from "../store.js";
import { renderBlocks } from "../blocks.js";
import { KIND } from "./home.js";

export default async function lessonView(el, id) {
  const lesson = lessonOf(id);
  if (!lesson) return null;
  const parts = parseLesson(await loadText(`lessons/${id}`)), cards = cardsOf(parts), mine = () => getState().lessons[id];
  const first = parts[0].title ? 0 : 1, end = parts.length - 1; // the untitled opening shows together with the first part
  if (!mine()) update((s) => { s.lessons[id] = { part: 0, done: false, at: Date.now() }; });
  else if (mine().done && syncCards(getState(), id, cards)) update(() => {}); // the lesson has changed since

  el.innerHTML = `<nav class="crumbs"><a href="#/track/${lesson.track}">${icon("back")} ${esc(trackOf(lesson.track).title)}</a></nav><h1>${esc(lesson.title)}</h1><p class="muted">Lesson, ${lesson.minutes} min</p><progress class="thin"></progress><article></article><footer></footer>`;
  const article = el.querySelector("article"), footer = el.querySelector("footer");
  let shown = 0;
  const showPart = (i) => {
    const part = document.createElement("section");
    if (parts[i].title) part.innerHTML = `<h2 tabindex="-1">${esc(parts[i].title)}</h2>`;
    article.append(part);
    renderBlocks(part, parts[i].blocks, { lesson });
    shown = i;
    return part;
  };
  const foot = () => {
    const bar = el.querySelector("progress"), { done } = mine();
    bar.max = parts.length - first;
    bar.value = done ? bar.max : shown - first;
    bar.setAttribute("aria-label", `Parts done: ${bar.value} of ${bar.max}`);
    if (!done) { footer.innerHTML = `<button type="button" class="btn primary big" data-action="go">${shown < end ? `Continue: ${esc(parts[shown + 1].title)}` : "Finish the lesson"} ${icon("next")}</button>`; return; }
    const labs = labsOf(id).filter((l) => !getState().labs[l.id]?.passed), next = labs[0] || nextStep(getState(), id);
    footer.innerHTML = `<p class="label">${icon("check")} Lesson done</p>${next ? `<p class="row"><a class="btn primary big" href="${next.href}">${KIND[next.kind]}: ${esc(next.title)} ${icon("next")}</a><a href="#/track/${lesson.track}">Back to the roadmap</a></p>` : `<p><a href="#/">Back to the roadmap</a></p>`}`;
  };
  for (let i = 0; i <= (mine().done ? end : Math.min(end, Math.max(first, mine().part || 0))); i++) showPart(i);
  foot();
  on(footer, "click", '[data-action="go"]', () => {
    const open = article.lastElementChild.querySelector(".check:not(.answered)");
    if (open) { toast("Answer the question first."); open.scrollIntoView({ block: "center", behavior: "smooth" }); open.querySelector(".option:not(:disabled)").focus({ preventScroll: true }); return; }
    if (shown < end) {
      update((s) => { s.lessons[id] = { ...s.lessons[id], part: shown + 1, at: Date.now() }; });
      const part = showPart(shown + 1);
      part.scrollIntoView({ behavior: "smooth" });
      part.querySelector("h2")?.focus({ preventScroll: true });
    } else {
      update((s) => { s.lessons[id] = { ...s.lessons[id], part: end, done: true, at: Date.now() }; syncCards(s, id, cards); });
      award(`lesson:${id}`, 50);
    }
    foot();
  });
  return lesson.title;
}
