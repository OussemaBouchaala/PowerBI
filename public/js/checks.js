// Lab checkers: pure functions, so the browser and the tests run the same checks.
// checkLab(lab, work, model) -> { ok, results: [{ name, ok, message }] }

import { build, readRef, readFilters } from "./dax/engine.js";
import { DaxError } from "./dax/parse.js";
import { isBlank } from "./dax/values.js";
import { runQuery, sourceTable, differences, STEPS } from "./pq/query.js";

const pass = (name, message = "") => ({ name, ok: true, message });
const fail = (name, message) => ({ name, ok: false, message });

export function show(v) {
  if (isBlank(v)) return "(blank)";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v !== "number") return String(v);
  return Number.isFinite(v) ? v.toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) < 1 ? 4 : 2 }) : Number.isNaN(v) ? "NaN" : "Infinity";
}
const close = (a, b) => {
  if (isBlank(a) || isBlank(b)) return isBlank(a) && isBlank(b);
  if (typeof a === "number" && typeof b === "number") return Object.is(a, b) || Math.abs(a - b) <= 0.005 + Math.abs(b) * 1e-9;
  return typeof a === typeof b && String(a).toLowerCase() === String(b).toLowerCase();
};
const uses = (lab, used, what) => (lab.uses || []).map((u) => (used(u) ? pass(`Uses ${what(u)}`) : fail(`Uses ${what(u)}`, "This lab practises it: solve the task with it.")));

/** The model of a lab: the shared one, plus the lab's own tables and signed-in user. */
export const labModel = (lab, model, user = lab.users?.[0]) => ({ ...model, user, tables: { ...model.tables, ...lab.tables } });

// Every column and measure of the solution is compared with the learner's, in each filter context of lab.by.
function dax(lab, code, model) {
  const results = (lab.users || [undefined]).flatMap((user) => {
    const m = labModel(lab, model, user), as = user ? ` as ${user}` : "";
    const mine = build(m, code || "", lab.setup), ref = build(m, lab.solution, lab.setup);
    const compare = (d) => {
      const name = `${d.table || ""}[${d.name}]${as}`, same = (x) => x.toLowerCase() === d.name.toLowerCase();
      if (d.kind === "column") {
        const got = Object.entries(mine.engine.calc[d.table] || {}).find(([col]) => same(col))?.[1], want = ref.engine.calc[d.table][d.name];
        if (!got) return fail(name, `Create it with: ${d.table}[${d.name}] = ...`);
        const i = want.findIndex((w, k) => !close(got[k], w));
        if (i < 0) return pass(name, `All ${want.length} rows match.`);
        const row = Object.entries(m.tables[d.table][i]).slice(0, 3).map((x) => x.join(" ")).join(", ");
        return fail(name, `Row with ${row}: expected ${show(want[i])}, got ${show(got[i])}.`);
      }
      if (!mine.engine.measures.has(d.name.toLowerCase())) return fail(name, `Define a measure named ${d.name}: ${d.name} = ...`);
      for (const place of lab.by || [""]) {
        const [by, filter] = place.split(" | "), filters = readFilters(filter);
        const contexts = by ? ref.engine.distinctValues(readRef(by), filters).map((v) => [`${by} = ${show(v)}`, [...filters, ...readFilters(`${by}:${v}`)]]) : [];
        if (lab.total !== false) contexts.push([by ? "the total" : "the result", filters]);
        for (const [label, fs] of contexts) {
          const scope = { selected: filters, scope: label.startsWith("the ") ? [] : [readRef(by)] };
          const want = ref.engine.scalar(ref.engine.measure(d.name, fs, scope)), got = mine.engine.scalar(mine.engine.measure(d.name, fs, scope));
          if (!close(got, want)) return fail(name, `For ${label}${filter ? ` (${filter.replace(":", " = ")})` : ""}: expected ${show(want)}, got ${show(got)}.`);
        }
      }
      return pass(name, "Right in every filter context the checker tried.");
    };
    return [
      ...mine.errors.map((e) => fail(e.text.split("\n")[0].slice(0, 60), `${e.message} ${e.hint}`.trim())),
      ...ref.defined.map((d) => { try { return compare(d); } catch (e) { if (e instanceof DaxError) return fail(`[${d.name}]`, `${e.message} ${e.hint}`.trim()); throw e; } }),
    ];
  });
  const source = (code || "").replace(/"(?:[^"]|"")*"/g, "").replace(/(\/\/|--).*|\/\*[^]*?\*\//g, "");
  return [...results, ...uses(lab, (fn) => new RegExp(`\\b${fn}\\s*\\(`, "i").test(source), (fn) => fn)];
}

export const labQueries = (lab) => Object.fromEntries(Object.entries(lab.queries).map(([name, raw]) => [name, sourceTable(raw, lab.headers)]));
export const runLab = (lab, steps) => { const q = labQueries(lab), [name] = Object.keys(q); return runQuery({ name, source: q[name], steps }, q); }; // the first query is the one to edit

function pq(lab, work) {
  const steps = work || [], got = runLab(lab, steps), target = runLab(lab, lab.solution).tables.at(-1);
  if (got.error) return [fail(`Step ${got.errorStep + 1} fails`, got.error)];
  const errors = got.tables.at(-1).rows.flat().filter((v) => v?.error).length;
  const diff = differences(got.tables.at(-1), target, lab.checkTypes);
  return [
    ...(errors ? [fail("No error cells", `${errors} cell${errors > 1 ? "s show" : " shows"} Error. Fix the value before the type change, or remove the row.`)] : []),
    diff.length ? fail("Same table as the target", diff.join(" ")) : pass("Same table as the target"),
    ...uses(lab, (type) => steps.some((s) => s.type === type), (type) => `“${STEPS[type].label}”`),
  ];
}

const tableOf = (ref) => ref.split("[")[0];
function model(lab, work) {
  const rels = (work?.rels || []).filter((r) => r.from && r.to).map((r) => (r.card === "one-to-many" ? { ...r, from: r.to, to: r.from, card: "many-to-one" } : r));
  const joins = (e) => (r) => (r.from === e.from && r.to === e.to) || (r.from === e.to && r.to === e.from);
  return [
    ...lab.expected.map((e) => {
      const name = `${e.from} → ${e.to}`, r = rels.find(joins(e));
      if (!r) return fail(name, "This relationship is missing.");
      if (r.from !== e.from || r.card !== "many-to-one") return fail(name, `The key repeats in ${tableOf(e.from)} and is unique in ${tableOf(e.to)}: many-to-one, from ${tableOf(e.from)} to ${tableOf(e.to)}.`);
      if (r.dir !== "single") return fail(name, "Use a single cross-filter direction: the dimension filters the fact.");
      if (Boolean(r.inactive) !== Boolean(e.inactive)) return fail(name, e.inactive ? "Two tables can have only one active relationship. Make this one inactive." : "This is the relationship most measures use: make it active.");
      return pass(name, e.inactive ? "Inactive, ready for USERELATIONSHIP." : "Many-to-one, single direction.");
    }),
    ...rels.filter((r) => !lab.expected.some((e) => joins(e)(r))).map((r) => fail(`${r.from} → ${r.to}`, "Remove this one. In a star schema a fact table only connects to dimensions, on their key.")),
    work?.dateTable === lab.dateTable ? pass("Date table marked") : fail("Date table marked", `Mark ${lab.dateTable} as the date table.`),
  ];
}

const classify = (lab, answers) => lab.items.map((it, i) => {
  const mine = answers?.[i];
  return mine === it.answer ? pass(it.name, it.why || it.answer) : fail(it.name, mine ? `Not “${mine}”. ${lab.nudge}` : "Choose an answer.");
});

function visual(lab, work) {
  const { visual: v, axis, measure } = lab.expected, has = (list, x) => list.includes(x || "");
  return [
    has(v, work?.visual) ? pass("Visual", work.visual === v[0] ? "Best choice." : `It works. A ${v[0]} chart is the usual first choice here.`) : fail("Visual", "Think about what the question compares: time, categories, or a single number."),
    has(axis, work?.axis) ? pass("Axis") : fail("Axis", axis[0] ? `Put ${axis[0]} on the axis.` : "A card shows one number: leave the axis empty."),
    has(measure, work?.measure) ? pass("Value") : fail("Value", `Use [${measure[0]}] as the value.`),
  ];
}

const CHECKS = { dax, pq, model, classify, visual };
export function checkLab(lab, work, m) {
  const results = CHECKS[lab.kind](lab, work, m);
  return { ok: results.every((r) => r.ok), results };
}

/** Work that solves the lab. */
export const solutionOf = (lab) => ({
  dax: () => lab.solution,
  pq: () => lab.solution,
  model: () => ({ rels: lab.expected.map((e) => ({ card: "many-to-one", dir: "single", ...e })), dateTable: lab.dateTable }),
  classify: () => lab.items.map((it) => it.answer),
  visual: () => ({ visual: lab.expected.visual[0], axis: lab.expected.axis[0], measure: lab.expected.measure[0] }),
})[lab.kind]();
