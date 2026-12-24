// DAX values: blank, conversions, comparison, dates (kept as "YYYY-MM-DD" text) and FORMAT.

import { DaxError } from "./parse.js";

export const BLANK = null;
export const isBlank = (v) => v === null || v === undefined;
export const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function toNum(v) {
  if (isBlank(v)) return 0;
  if (typeof v !== "string") return Number(v);
  if (v.trim() && !isNaN(v)) return Number(v);
  throw new DaxError(`Cannot convert the text "${v}" to a number.`);
}
export function toBool(v) {
  if (typeof v !== "string") return Boolean(v);
  if (/^(true|false)$/i.test(v)) return /^t/i.test(v);
  throw new DaxError(`Cannot use "${v}" as TRUE/FALSE.`);
}
export const toStr = (v) => (isBlank(v) ? "" : typeof v === "boolean" ? String(v).toUpperCase() : String(v));

/** Text compares without case, blank equals 0, "" and FALSE, and a number never compares with a text. */
export function compare(a, b) {
  const like = (v, other) => (isBlank(v) ? (typeof other === "string" ? "" : 0) : typeof v === "boolean" ? Number(v) : v);
  const x = like(a, b), y = like(b, a);
  if (typeof x !== typeof y) {
    throw new DaxError(`DAX comparison operations do not support comparing a number with text ("${x}" and "${y}").`,
      'Compare numbers with numbers and text with text, e.g. Date[Year] = 2026, not "2026".');
  }
  const [p, q] = typeof x === "string" ? [x.toLowerCase(), y.toLowerCase()] : [x, y];
  return p < q ? -1 : p > q ? 1 : 0;
}

// ---- dates
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const iso = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
export const parts = (d) => d.split("-").map(Number);
export const addDays = (d, n) => { const [y, m, day] = parts(d); return iso(y, m, day + n); };
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const weekday = (d) => new Date(d).getUTCDay();
export const daysInMonth = (y, m) => parts(iso(y, m + 1, 0))[2];

const SPAN = { MONTH: 1, QUARTER: 3, YEAR: 12 };
/** Moves a date by n units. The last day of a month lands on the last day of the target month. */
export function shift(d, n, unit) {
  if (unit === "DAY") return addDays(d, n);
  const [y, m, day] = parts(d);
  const [ty, tm] = parts(iso(y, m + n * SPAN[unit], 1));
  const last = daysInMonth(ty, tm);
  return iso(ty, tm, day === daysInMonth(y, m) ? last : Math.min(day, last));
}
/** First and last day of the month, quarter or year that is n units away from the one holding d. */
export function period(d, unit, n = 0) {
  if (unit === "DAY") return [addDays(d, n), addDays(d, n)];
  const [y, m] = parts(d), span = SPAN[unit];
  const first = Math.floor((m - 1) / span + n) * span + 1;
  return [iso(y, first, 1), iso(y, first + span, 0)];
}

export function format(v, f) {
  if (isBlank(v)) return "";
  if (isDate(v)) {
    const [y, m, d] = parts(v), two = (n) => String(n).padStart(2, "0"), day = DAYS[weekday(v)];
    const out = { yyyy: y, yy: two(y % 100), mmmm: MONTHS[m - 1], mmm: MONTHS[m - 1].slice(0, 3), mm: two(m), m, dddd: day, ddd: day.slice(0, 3), dd: two(d), d, q: Math.ceil(m / 3) };
    return f.replace(/yyyy|yy|m{1,4}|d{1,4}|q/gi, (t) => out[t.toLowerCase()]);
  }
  const m = f.match(/^(#,(?:##)?)?0(\.(0+))?(%)?$/);
  if (!m) return toStr(v);
  const digits = m[3]?.length ?? 0;
  return (toNum(v) * (m[4] ? 100 : 1)).toLocaleString("en-US", { useGrouping: Boolean(m[1]), minimumFractionDigits: digits, maximumFractionDigits: digits }) + (m[4] || "");
}

/** A value as the reader sees it. */
export function show(v) {
  if (isBlank(v)) return "(blank)";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v !== "number") return String(v);
  return Number.isFinite(v) ? v.toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) < 1 ? 4 : 2 }) : Number.isNaN(v) ? "NaN" : "Infinity";
}
