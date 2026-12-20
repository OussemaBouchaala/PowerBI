// Progress state shape and merge rules. Shared by the browser and the /api/progress function, so a save from
// two devices (or two tabs) is merged instead of one overwriting the other.
//
// XP is never a stored counter: it is the sum of "awards", each keyed by what earned it (lesson:l01, lab:d3,
// check:l12:2, review:<card>:<day>). Re-doing something can't award it twice, and merging is a union.
// "Reset progress" stores resetAt: anything older is dropped on every device at its next sync.

export const STATE_VERSION = 1;

export function emptyState() {
  return { v: STATE_VERSION, updatedAt: 0, resetAt: 0, awards: {}, lessons: {}, labs: {}, cards: {}, exams: {}, sandbox: null };
}

const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
const num = (x) => (typeof x === "number" && isFinite(x) ? x : 0);

// Accept anything that looks like a state; fill defaults; drop junk. Throws on non-objects.
export function normalize(raw) {
  if (!isObj(raw)) throw new Error("Progress data must be a JSON object.");
  const s = emptyState();
  s.updatedAt = num(raw.updatedAt);
  s.resetAt = num(raw.resetAt);
  for (const key of ["awards", "lessons", "labs", "cards", "exams"]) {
    if (isObj(raw[key])) {
      for (const [k, v] of Object.entries(raw[key])) if (isObj(v) && k.length <= 200) s[key][k] = v;
    }
  }
  for (const [k, a] of Object.entries(s.awards)) {
    s.awards[k] = { xp: Math.max(0, Math.min(500, num(a.xp))), at: num(a.at) };
  }
  if (isObj(raw.sandbox) && typeof raw.sandbox.code === "string") s.sandbox = { code: raw.sandbox.code.slice(0, 20000), at: num(raw.sandbox.at) };
  return s;
}

const newer = (a, b) => (num(b && b.at) > num(a && a.at) ? b : a);

export function merge(aRaw, bRaw) {
  const a = normalize(aRaw), b = normalize(bRaw);
  const resetAt = Math.max(a.resetAt, b.resetAt);
  // A side whose last change predates the newest reset is stale: everything in it was wiped.
  const sides = [a, b].filter((s) => s.updatedAt >= resetAt || s.resetAt === resetAt);
  const out = emptyState();
  out.resetAt = resetAt;
  out.updatedAt = Math.max(a.updatedAt, b.updatedAt);
  const keep = (x) => num(x && x.at) >= resetAt;

  for (const s of sides) {
    for (const [k, v] of Object.entries(s.awards)) if (keep(v) && !out.awards[k]) out.awards[k] = v;
    for (const [k, v] of Object.entries(s.lessons)) {
      if (!keep(v)) continue;
      const o = out.lessons[k];
      out.lessons[k] = o ? { part: Math.max(num(o.part), num(v.part)), done: !!(o.done || v.done), at: Math.max(num(o.at), num(v.at)) } : v;
    }
    for (const [k, v] of Object.entries(s.labs)) {
      if (!keep(v)) continue;
      const o = out.labs[k];
      if (!o) { out.labs[k] = v; continue; }
      const n = newer(o, v);
      out.labs[k] = { ...n, passed: !!(o.passed || v.passed), solutionShown: !!(o.solutionShown || v.solutionShown) };
    }
    for (const [k, v] of Object.entries(s.cards)) if (keep(v)) out.cards[k] = newer(out.cards[k], v);
    for (const [k, v] of Object.entries(s.exams)) {
      if (!keep(v)) continue;
      const o = out.exams[k];
      out.exams[k] = o ? { best: Math.max(num(o.best), num(v.best)), passed: !!(o.passed || v.passed), at: Math.max(num(o.at), num(v.at)) } : v;
    }
    if (s.sandbox && keep(s.sandbox)) out.sandbox = newer(out.sandbox, s.sandbox);
  }
  return out;
}

export function totalXp(state) {
  return Object.values(state.awards).reduce((s, a) => s + num(a.xp), 0);
}

// Level n needs 100 * n * (n + 1) / 2 XP in total: 100, 300, 600, 1000...
export function levelOf(xp) {
  let level = 1;
  while (xp >= (100 * level * (level + 1)) / 2) level++;
  const prev = (100 * (level - 1) * level) / 2;
  const next = (100 * level * (level + 1)) / 2;
  return { level, into: xp - prev, need: next - prev };
}

// Local calendar day (the learner's time zone), not UTC.
export function dayKey(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function streaks(state, now = Date.now()) {
  const days = new Set(Object.values(state.awards).map((a) => dayKey(a.at)));
  const step = (key, n) => {
    const [y, m, d] = key.split("-").map(Number);
    return dayKey(new Date(y, m - 1, d + n, 12).getTime());
  };
  let current = 0;
  let k = dayKey(now);
  if (!days.has(k)) k = step(k, -1); // today not done yet: the streak is still alive from yesterday
  while (days.has(k)) { current++; k = step(k, -1); }
  let best = 0;
  for (const d of days) {
    if (days.has(step(d, -1))) continue;
    let n = 0, x = d;
    while (days.has(x)) { n++; x = step(x, 1); }
    best = Math.max(best, n);
  }
  return { current, best, days };
}
