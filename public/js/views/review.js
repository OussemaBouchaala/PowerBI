// Spaced repetition: the cards that are due, a few at a time.

import { cardsOf, esc, inline, parseLesson } from "../render.js";
import { on, refresh } from "../ui.js";
import { cardId, dayKey, deckSize, dueCards, graded, lessonOf, nextDue, shuffle, syncCards } from "../course.js";
import { award, getState, loadText, update } from "../store.js";

const ROUND = 20;

export default async function review(el) {
  const texts = new Map(); // card id -> { q, a, lesson }
  for (const lessonId of new Set(Object.keys(getState().cards).map((id) => id.split(":")[0]))) {
    const lesson = lessonOf(lessonId);
    if (!lesson) continue;
    const cards = cardsOf(parseLesson(await loadText(`lessons/${lessonId}`)));
    if (syncCards(getState(), lessonId, cards)) update(() => {});
    for (const c of cards) texts.set(cardId(lessonId, c), { ...c, lesson });
  }
  const queue = shuffle(dueCards(getState()).filter((id) => texts.has(id)).slice(0, ROUND)), again = new Set();
  let at = 0, open = false;
  const end = () => {
    const left = dueCards(getState()).filter((id) => texts.has(id)).length, size = deckSize(getState());
    el.innerHTML = `<h1>Review</h1><p class="lead">${!size ? "Your deck is empty. Finish a lesson and its flashcards arrive here." : queue.length ? `Round done: ${queue.length} card${queue.length > 1 ? "s" : ""}.` : "Nothing to review now."}</p>
      ${size ? `<p class="muted">${size} cards in your deck. ${left ? `${left} still due.` : `The next one is due ${new Date(nextDue(getState())).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}.`}</p>` : ""}
      <p class="row">${left ? `<button type="button" class="btn primary" data-action="more">Review more</button>` : ""}<a class="btn" href="#/">Back to the roadmap</a></p>`;
  };
  const card = () => {
    if (at >= queue.length) return end();
    const { q, a, lesson } = texts.get(queue[at]);
    el.innerHTML = `<h1 class="small-title">Review</h1><progress class="thin" max="${queue.length}" value="${at}" aria-label="Card ${at + 1} of ${queue.length}"></progress>
      <article class="flashcard"><p class="muted small"><a href="#/lesson/${lesson.id}">${esc(lesson.title)}</a></p><p class="question">${inline(q)}</p>${open ? `<p class="answer">${inline(a)}</p>` : ""}</article>
      <p class="row">${open ? `<button type="button" class="btn big" data-knew="0">I forgot <kbd>1</kbd></button><button type="button" class="btn primary big" data-knew="1">I knew it <kbd>2</kbd></button>` : `<button type="button" class="btn primary big" data-action="show">Show the answer <kbd>Space</kbd></button>`}</p>
      ${open ? "" : `<p class="muted small">Say the answer to yourself before you look.</p>`}`;
    el.querySelector(open ? '[data-knew="1"]' : '[data-action="show"]').focus();
  };
  const grade = (knew) => {
    const id = queue[at++];
    update((s) => { s.cards[id] = graded(s.cards[id], knew && !again.has(id)); }); // a card missed today starts again, even when known on the second try
    award(`review:${id}:${dayKey()}`, 2);
    if (!knew && !again.has(id)) { again.add(id); queue.push(id); }
    open = false;
    card();
  };
  on(el, "click", '[data-action="show"]', () => { open = true; card(); });
  on(el, "click", "[data-knew]", (b) => grade(b.dataset.knew === "1"));
  on(el, "click", '[data-action="more"]', refresh);
  const keys = (e) => {
    if (!el.isConnected) return removeEventListener("keydown", keys);
    if (e.target.closest("dialog, input, textarea")) return;
    if (open && (e.key === "1" || e.key === "2")) grade(e.key === "2");
  };
  addEventListener("keydown", keys);
  card();
  return "Review";
}
