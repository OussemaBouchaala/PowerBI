// What the saved progress means for the course: steps done, what comes next, review cards, levels, streaks and badges.
// Pure functions of a state (see merge.js), so they are easy to test.

import { COURSE, TRACKS, LESSONS, BADGES } from "./curriculum.js";
import { LABS } from "./labs.js";
import { hashId } from "./render.js";

const DAY = 86_400_000;
const DONE = { lesson: (s, id) => s.lessons[id]?.done, lab: (s, id) => s.labs[id]?.passed, exam: (s, id) => s.exams[id]?.passed };
export const isDone = (state, step) => Boolean(DONE[step.kind](state, step.id));

/** The first step left after the given one (by default the furthest one done), then anything that was skipped. */
export function nextStep(state, id) {
  const from = id ? COURSE.findIndex((s) => s.id === id) : COURSE.findLastIndex((s) => isDone(state, s));
  return [...COURSE.slice(from + 1), ...COURSE].find((s) => !isDone(state, s) && s.id !== id) || null;
}
export function progressOf(state, steps = COURSE) {
  const left = steps.filter((s) => !isDone(state, s));
  return { done: steps.length - left.length, total: steps.length, minutes: left.reduce((sum, s) => sum + s.minutes, 0) };
}

// ---- review deck: boxes with growing intervals. A card is { box, due, at, lesson }, and `gone` once its lesson dropped it.
export const INTERVALS = [0, 1, 3, 7, 16, 35, 90]; // days
export const cardId = (lessonId, card) => `${lessonId}:${hashId(card.q)}`;
/** Adds the new cards of a finished lesson and retires the ones it no longer has. Returns true when something changed. */
export function syncCards(state, lessonId, cards, now = Date.now()) {
  const ids = new Set(cards.map((c) => cardId(lessonId, c)));
  const added = [...ids].filter((id) => !state.cards[id] || state.cards[id].gone);
  const gone = Object.keys(state.cards).filter((id) => id.startsWith(`${lessonId}:`) && !ids.has(id) && !state.cards[id].gone);
  for (const id of added) state.cards[id] = { box: 0, due: now, at: now, lesson: lessonId };
  for (const id of gone) state.cards[id] = { ...state.cards[id], gone: true, at: now };
  return added.length + gone.length > 0;
}
export function graded(card, knew, now = Date.now()) {
  const box = knew ? Math.min(INTERVALS.length - 1, (card.box || 0) + 1) : 0;
  return { ...card, box, due: now + (knew ? INTERVALS[box] * DAY : 600_000), at: now };
}
const deck = (state) => Object.entries(state.cards).filter(([, c]) => !c.gone);
export const deckSize = (state) => deck(state).length;
export const dueCards = (state, now = Date.now()) => deck(state).filter(([, c]) => (c.due || 0) <= now).sort((a, b) => (a[1].due || 0) - (b[1].due || 0)).map(([id]) => id);
export const nextDue = (state) => Math.min(...deck(state).map(([, c]) => c.due || 0));

// ---- XP, levels and streaks
export const totalXp = (state) => Object.values(state.awards).reduce((sum, a) => sum + a.xp, 0);
/** Level n is reached with 100, 300, 600, 1000... XP. */
export function levelOf(xp) {
  let level = 1;
  while (xp >= 50 * level * (level + 1)) level++;
  const from = 50 * (level - 1) * level;
  return { level, into: xp - from, need: 100 * level };
}
/** The calendar day in the learner's own time zone. */
export function dayKey(at = Date.now(), shift = 0) {
  const d = new Date(at), day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + shift, 12), two = (n) => String(n).padStart(2, "0");
  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
}
const before = (key) => dayKey(new Date(`${key}T12:00`), -1);
export function streaks(state, now = Date.now()) {
  const days = new Set(Object.values(state.awards).map((a) => dayKey(a.at)));
  const run = (key) => { let n = 0; for (; days.has(key); key = before(key)) n++; return n; };
  return { days, current: run(dayKey(now)) || run(dayKey(now, -1)), best: Math.max(0, ...[...days].map(run)) }; // yesterday still counts today
}

export function badges(state) {
  const labs = LABS.filter((l) => state.labs[l.id]?.passed);
  const stats = {
    labs, exams: state.exams,
    lessons: LESSONS.filter((l) => state.lessons[l.id]?.done).length,
    kind: (k) => labs.filter((l) => l.kind === k).length,
    has: (id) => labs.some((l) => l.id === id),
    bestStreak: streaks(state).best,
    reviews: Object.keys(state.awards).filter((k) => k.startsWith("review:")).length,
  };
  return BADGES.map(([id, title, how, test]) => ({ id, title, how, got: Boolean(test(stats)) }));
}

// ---- exams
export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const trackOf = (id) => TRACKS.find((t) => t.id === id);
export const lessonOf = (id) => LESSONS.find((l) => l.id === id);
