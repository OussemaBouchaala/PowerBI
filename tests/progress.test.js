import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyState, merge, normalize, restore } from "../public/js/merge.js";
import { badges, cardId, dayKey, deckSize, dueCards, graded, isDone, levelOf, nextStep, progressOf, streaks, syncCards, totalXp, INTERVALS } from "../public/js/course.js";
import { COURSE, LESSONS, MOCK, TRACKS } from "../public/js/curriculum.js";
import { LABS } from "../public/js/labs.js";

const NOW = new Date(2026, 11, 20, 10).getTime(), DAY = 86_400_000;
const lesson = (id, at = NOW) => ({ lessons: { [id]: { part: 3, done: true, at } }, awards: { [`lesson:${id}`]: { xp: 50, at } } });
const state = (over = {}) => ({ ...emptyState(), updatedAt: NOW, ...over });

// Exactly what version 1 of the platform saved.
const SAVED = {
  v: 1, updatedAt: NOW, resetAt: 0,
  awards: { "lesson:l01-what-is-power-bi": { xp: 50, at: NOW - DAY }, "lab:d6-bike-sales": { xp: 40, at: NOW }, "check:l01-what-is-power-bi:1x2y3z": { xp: 10, at: NOW }, "review:l01-what-is-power-bi:abc:2026-12-20": { xp: 2, at: NOW }, "exam:start": { xp: 100, at: NOW } },
  lessons: { "l01-what-is-power-bi": { part: 4, done: true, at: NOW - DAY }, "l04-clean-types-text": { part: 1, done: false, at: NOW } },
  labs: {
    "d6-bike-sales": { work: 'Bike Sales = CALCULATE([Total Sales], Product[Category] = "Bikes")', checks: 3, passed: true, solutionShown: true, at: NOW },
    "p1-headers-types": { work: [{ type: "promoteHeaders", params: {} }, { type: "changeType", params: { col: "Quantity", to: "whole" } }], checks: 1, passed: false, at: NOW },
    "m1-build-star": { work: { rels: [{ from: "Sales[ProductKey]", to: "Product[ProductKey]", card: "many-to-one", dir: "single" }], dateTable: "Date" }, at: NOW },
    "v3-kpi-card": { work: { visual: "card", axis: "", measure: "Orders" }, checks: 1, passed: true, at: NOW },
  },
  cards: { "l01-what-is-power-bi:abc": { box: 2, due: NOW + 3 * DAY, at: NOW, lesson: "l01-what-is-power-bi" } },
  exams: { start: { best: 90, passed: true, at: NOW } },
  sandbox: { code: "Total = 1", by: "Date[Year]", filter: "Customer[City]:Sfax", visual: "bar", at: NOW },
};

test("progress saved by the previous version is read back unchanged", () => {
  assert.deepEqual(normalize(SAVED), SAVED);
  assert.deepEqual(merge(emptyState(), SAVED), SAVED);
  const again = merge(SAVED, SAVED);
  for (const [id, lab] of Object.entries(SAVED.labs)) assert.deepEqual([again.labs[id].work, again.labs[id].passed], [lab.work, Boolean(lab.passed)]);
  assert.deepEqual([again.cards, again.exams, again.sandbox, again.awards], [SAVED.cards, SAVED.exams, SAVED.sandbox, SAVED.awards]);
  assert.equal(totalXp(normalize(SAVED)), 202);
  for (const id of Object.keys(SAVED.lessons)) assert.ok(LESSONS.some((l) => l.id === id), id);
  for (const id of Object.keys(SAVED.labs)) assert.ok(LABS.some((l) => l.id === id), id);
});

test("ids that saved progress refers to still exist", () => {
  const old = "l01-what-is-power-bi l02-reading-a-report l03-power-query-steps l04-clean-types-text l05-shape-unpivot-group l06-combine-merge-append l07-star-schema l08-relationships l09-date-table l10-columns-vs-measures l11-aggregations-iterators l12-filter-context-calculate l13-context-transition l14-time-intelligence l15-clean-dax l16-choosing-visuals l17-interactions-drill l18-design-accessibility l19-publish-share-refresh l20-rls-governance p1-headers-types p2-clean-customers p3-fix-errors p4-unpivot-targets p5-group-cities p6-append-merge m1-build-star m2-fact-or-dimension d1-amount-column d2-first-measures d3-profit-margin d4-orders-aov d5-related-column d6-bike-sales d7-share-of-total d8-big-lines d9-big-customers d10-ytd d11-yoy d12-rank-products d13-price-band v1-trend v2-compare-cities v3-kpi-card start prepare model dax visualize manage";
  const ids = new Set(COURSE.map((s) => s.id));
  assert.deepEqual(old.split(" ").filter((id) => !ids.has(id)), []);
  assert.equal(ids.size, COURSE.length, "ids are unique");
  assert.equal(COURSE.filter((s) => s.kind === "lab").length, LABS.length, "every lab belongs to a lesson");
});

test("junk is dropped, non-objects are refused", () => {
  const s = normalize({ awards: { a: { xp: 9e9, at: "x" }, b: 3 }, lessons: [], sandbox: { code: 5 } });
  assert.deepEqual(s.awards, { a: { xp: 500, at: 0 } });
  assert.deepEqual([s.lessons, s.sandbox], [{}, null]);
  assert.throws(() => normalize([]), /JSON object/);
});

test("two devices are combined and XP is never counted twice", () => {
  const phone = state({ ...lesson("l01-what-is-power-bi"), labs: { x: { work: "old", passed: true, at: NOW } }, exams: { dax: { best: 60, passed: false, at: NOW } } });
  const laptop = state({ ...lesson("l02-reading-a-report"), labs: { x: { work: "new", passed: false, at: NOW + 5 } }, exams: { dax: { best: 90, passed: true, at: NOW - 5 } } });
  laptop.awards["lesson:l01-what-is-power-bi"] = { xp: 50, at: NOW + 9 };
  const m = merge(phone, laptop);
  assert.equal(totalXp(m), 100);
  assert.deepEqual(m.labs.x, { work: "new", passed: true, solutionShown: false, at: NOW + 5 });
  assert.deepEqual(m.exams.dax, { best: 90, passed: true, at: NOW });
  assert.equal(totalXp(merge(laptop, phone)), 100);
});

test("a reset wins over older saves, and later work is kept", () => {
  const before = state(lesson("l01-what-is-power-bi", NOW));
  const reset = { ...emptyState(), resetAt: NOW + 10, updatedAt: NOW + 10 };
  assert.deepEqual(merge(before, reset).lessons, {});
  const after = { ...reset, ...lesson("l02-reading-a-report", NOW + 20), updatedAt: NOW + 20 };
  assert.deepEqual(Object.keys(merge(before, after).lessons), ["l02-reading-a-report"]);
});

test("a backup from before a reset can be imported again, and stays after the next sync", () => {
  const backup = state({ ...lesson("l01-what-is-power-bi", NOW), sandbox: { code: "X = 1", by: "", filter: "", visual: "matrix", at: NOW } }), reset = { ...emptyState(), resetAt: NOW + 10, updatedAt: NOW + 10 };
  const back = restore(reset, JSON.parse(JSON.stringify(backup)));
  for (const s of [back, merge(back, reset), merge(reset, back)]) {
    assert.equal(s.lessons["l01-what-is-power-bi"].done, true);
    assert.equal(totalXp(s), 50);
    assert.equal(s.sandbox.code, "X = 1");
  }
});

test("the next step continues after the furthest one done, then goes back to what was skipped", () => {
  assert.equal(nextStep(emptyState()).id, "l01-what-is-power-bi");
  assert.equal(nextStep(state(lesson("l01-what-is-power-bi"))).id, "l02-reading-a-report");
  assert.equal(nextStep(state(lesson("l08-relationships"))).id, "m1-build-star", "new lessons earlier in the course do not pull a learner back");
  const all = state();
  for (const s of COURSE) (all[`${s.kind}s`])[s.id] = { done: true, passed: true, at: NOW };
  assert.equal(nextStep(all), null);
  assert.deepEqual(progressOf(all), { done: COURSE.length, total: COURSE.length, minutes: 0 });
  delete all.labs["p1-headers-types"];
  assert.equal(nextStep(all).id, "p1-headers-types");
  assert.ok(!isDone(all, nextStep(all)));
});

test("review cards: growing intervals, forgotten ones come back soon, dropped ones leave the deck", () => {
  const s = emptyState(), id = "l01-what-is-power-bi", cards = [{ q: "One", a: "1" }, { q: "Two", a: "2" }];
  assert.ok(syncCards(s, id, cards, NOW));
  assert.ok(!syncCards(s, id, cards, NOW), "nothing new the second time");
  assert.equal(dueCards(s, NOW).length, 2);
  const one = cardId(id, cards[0]);
  s.cards[one] = graded(s.cards[one], true, NOW);
  assert.equal(s.cards[one].due, NOW + INTERVALS[1] * DAY);
  assert.deepEqual(dueCards(s, NOW), [cardId(id, cards[1])]);
  assert.equal(graded({ box: 6 }, true, NOW).due, NOW + 90 * DAY);
  assert.deepEqual([graded({ box: 4 }, false, NOW).box, graded({ box: 4 }, false, NOW).due], [0, NOW + 600_000]);
  assert.ok(syncCards(s, id, [cards[0], { q: "Three", a: "3" }], NOW + 1));
  assert.deepEqual([deckSize(s), s.cards[one].box], [2, 1]);
  assert.ok(syncCards(s, id, cards, NOW + 2) && deckSize(s) === 2, "a card that returns starts again");
});

test("levels, streaks and badges", () => {
  assert.deepEqual([levelOf(0), levelOf(99).level, levelOf(100).level, levelOf(350)], [{ level: 1, into: 0, need: 100 }, 1, 2, { level: 3, into: 50, need: 300 }]);
  const s = emptyState();
  for (const d of [0, 1, 2, 5, 6]) s.awards[`k${d}`] = { xp: 1, at: NOW - d * DAY };
  assert.deepEqual([streaks(s, NOW).current, streaks(s, NOW).best], [3, 3]);
  delete s.awards.k0;
  assert.equal(streaks(s, NOW).current, 2, "yesterday keeps the streak alive");
  assert.equal(streaks(s, NOW + DAY).current, 0);
  assert.equal(dayKey(new Date(2026, 0, 1, 23, 59)), "2026-01-01");
  const got = (st) => badges(st).filter((b) => b.got).map((b) => b.id);
  assert.deepEqual(got(emptyState()), []);
  assert.deepEqual(got(normalize(SAVED)), ["first-lesson", "first-lab"]);
  const exams = Object.fromEntries(TRACKS.map((t) => [t.id, { passed: true, best: 80, at: NOW }]));
  assert.deepEqual(got(state({ exams })), ["exam-ready"]);
  assert.deepEqual(got(state({ exams: { ...exams, [MOCK.id]: { passed: true } } })), ["exam-ready", "pl300"]);
});
