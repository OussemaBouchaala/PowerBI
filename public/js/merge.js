// The saved progress: its shape and merge rules, shared by the browser and /api/progress, so saves from two devices
// or two tabs are combined instead of one overwriting the other.
//
// XP is the sum of "awards", each keyed by what earned it (lesson:l01, lab:d3, review:<card>:<day>), so doing something
// again cannot award it twice and merging is a union. A reset stores resetAt: anything older is dropped everywhere.

export const emptyState = () => ({ v: 1, updatedAt: 0, resetAt: 0, awards: {}, lessons: {}, labs: {}, cards: {}, exams: {}, sandbox: null });

const isObj = (x) => Boolean(x) && typeof x === "object" && !Array.isArray(x);
const num = (x) => (Number.isFinite(x) ? x : 0);
const text = (x, max) => (typeof x === "string" ? x.slice(0, max) : "");
const newer = (a, b) => (num(b?.at) > num(a?.at) ? b : a);
const MAPS = ["awards", "lessons", "labs", "cards", "exams"];

/** Accepts anything that looks like saved progress, fills in what is missing and drops junk. */
export function normalize(raw) {
  if (!isObj(raw)) throw new Error("Progress data must be a JSON object.");
  const s = { ...emptyState(), updatedAt: num(raw.updatedAt), resetAt: num(raw.resetAt) };
  for (const map of MAPS) if (isObj(raw[map])) s[map] = Object.fromEntries(Object.entries(raw[map]).filter(([k, v]) => isObj(v) && k.length <= 200));
  for (const [k, a] of Object.entries(s.awards)) s.awards[k] = { xp: Math.max(0, Math.min(500, num(a.xp))), at: num(a.at) };
  const box = raw.sandbox;
  if (isObj(box) && typeof box.code === "string") s.sandbox = { code: text(box.code, 20000), by: text(box.by, 100), filter: text(box.filter, 200), visual: text(box.visual, 20), at: num(box.at) };
  return s;
}

// How two entries for the same key are combined.
const JOIN = {
  awards: (a) => a,
  cards: newer,
  lessons: (a, b) => ({ part: Math.max(num(a.part), num(b.part)), done: Boolean(a.done || b.done), at: Math.max(num(a.at), num(b.at)) }),
  labs: (a, b) => ({ ...newer(a, b), passed: Boolean(a.passed || b.passed), solutionShown: Boolean(a.solutionShown || b.solutionShown) }),
  exams: (a, b) => ({ best: Math.max(num(a.best), num(b.best)), passed: Boolean(a.passed || b.passed), at: Math.max(num(a.at), num(b.at)) }),
};
export function merge(x, y) {
  const a = normalize(x), b = normalize(y), resetAt = Math.max(a.resetAt, b.resetAt);
  const out = { ...emptyState(), resetAt, updatedAt: Math.max(a.updatedAt, b.updatedAt) };
  const keep = (e) => num(e?.at) >= resetAt;
  for (const side of [a, b]) {
    if (side.updatedAt < resetAt && side.resetAt !== resetAt) continue; // saved before the reset
    for (const map of MAPS) for (const [k, v] of Object.entries(side[map])) if (keep(v)) out[map][k] = out[map][k] ? JOIN[map](out[map][k], v) : v;
    if (keep(side.sandbox)) out.sandbox = newer(out.sandbox || side.sandbox, side.sandbox);
  }
  return out;
}
/** Adds a backup to the progress. Its entries may be older than a reset, so they are dated to survive it. */
export function restore(state, raw) {
  const { resetAt } = state, file = { ...normalize(raw), resetAt, updatedAt: Date.now() };
  for (const e of [...MAPS.flatMap((map) => Object.values(file[map])), file.sandbox]) if (e) e.at = Math.max(num(e.at), resetAt);
  return merge(state, file);
}
