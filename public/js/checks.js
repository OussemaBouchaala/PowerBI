// Lab checkers. Pure functions (no DOM), so the browser and the test suite run exactly the same checks.

import { Engine, DaxError, parse, isBlank } from "./dax.js";
import { runQuery, sourceTable, compareTables } from "./pq.js";

// ------------------------------------------------------------------------------------------- DAX

// Split an editor's text into definitions. A new definition starts on a line that is not indented and looks
// like "Name = ..." or "Table[Column] = ...". VAR/RETURN lines and indented lines continue the current one.
export function splitDefinitions(code) {
  const defs = [];
  let cur = null;
  const START = /^(?!(?:VAR|RETURN)\b)(?:'[^']+'|[A-Za-z_][\w ]*?)?\s*(?:\[[^\]]+\])?[^=()"\[\]<>!]*?\s*:?=(?!=)/i;
  for (const line of code.split(/\r?\n/)) {
    const startsDef = line.length && !/^\s/.test(line) && !/^(\/\/|--)/.test(line) && START.test(line) && line.indexOf("=") > 0;
    if (startsDef) {
      cur = { text: line };
      defs.push(cur);
    } else if (cur) {
      cur.text += "\n" + line;
    } else if (line.trim() && !/^\s*(\/\/|--)/.test(line)) {
      cur = { text: line };
      defs.push(cur);
    }
  }
  return defs.map((d) => d.text.trim()).filter(Boolean);
}

// Strip strings and comments, so "uses CALCULATE" checks look at code only.
function codeOnly(text) {
  return text.replace(/"(?:[^"]|"")*"/g, '""').replace(/\/\/.*$|--.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

function parseColRef(ref) {
  const m = ref.match(/^'?([^'\[]+)'?\[([^\]]+)\]$/);
  if (!m) throw new Error(`Bad column ref ${ref}`);
  return { table: m[1], col: m[2] };
}

export function buildEngine(model, defs, defaultTable) {
  const engine = new Engine(model);
  const errors = [];
  const defined = [];
  for (const text of defs) {
    try {
      const d = engine.define(text, defaultTable);
      defined.push(d);
    } catch (e) {
      if (!(e instanceof DaxError)) throw e;
      errors.push({ text, message: e.message, hint: e.hint });
    }
  }
  return { engine, errors, defined };
}

const close = (a, b) => {
  if (isBlank(a) && isBlank(b)) return true;
  if (isBlank(a) || isBlank(b)) return false;
  if (typeof a === "number" && typeof b === "number") {
    if (!isFinite(a) || !isFinite(b)) return Object.is(a, b) || (isNaN(a) && isNaN(b));
    return Math.abs(a - b) <= 0.005 + Math.abs(b) * 1e-9;
  }
  if (typeof a === "string" && typeof b === "string") return a.toLowerCase() === b.toLowerCase();
  return a === b;
};

export function fmtValue(v) {
  if (isBlank(v)) return "(blank)";
  if (typeof v === "number") {
    if (!isFinite(v)) return isNaN(v) ? "NaN" : v > 0 ? "Infinity" : "-Infinity";
    return Math.abs(v) < 1 && v !== 0 ? v.toFixed(4) : v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  return String(v);
}

// Returns { ok, results: [{ name, ok, message }], errors }
export function checkDaxLab(model, lab, code) {
  const results = [];
  const learnerDefs = splitDefinitions(code);
  const setup = lab.setup || [];
  const { engine, errors } = buildEngine(model, setup.concat(learnerDefs));
  for (const err of errors) {
    results.push({ name: `Formula error in: ${err.text.split("\n")[0].slice(0, 60)}`, ok: false, message: `${err.message} ${err.hint || ""}`.trim() });
  }

  const ref = buildEngine(model, setup).engine;
  const src = codeOnly(code);

  for (const exp of lab.expects) {
    if (exp.type === "column") {
      const name = `Calculated column ${exp.table}[${exp.name}]`;
      const mine = engine.calc[exp.table] && Object.keys(engine.calc[exp.table]).find((c) => c.toLowerCase() === exp.name.toLowerCase());
      if (!mine) {
        results.push({ name, ok: false, message: `Create the column with: ${exp.table}[${exp.name}] = ...` });
        continue;
      }
      ref.addColumn(exp.table, "__ref", exp.reference);
      const want = ref.calc[exp.table].__ref;
      const got = engine.calc[exp.table][mine];
      const bad = want.findIndex((w, i) => !close(got[i], w));
      if (bad >= 0) {
        const row = model.tables[exp.table][bad];
        const label = Object.entries(row).slice(0, 3).map(([k, v]) => `${k} ${v}`).join(", ");
        results.push({ name, ok: false, message: `Row with ${label}: expected ${fmtValue(want[bad])}, got ${fmtValue(got[bad])}.` });
      } else {
        results.push({ name, ok: true, message: `All ${want.length} rows match.` });
      }
      continue;
    }

    // measure
    const name = `Measure [${exp.name}]` + (exp.filters && exp.filters.length ? ` (with ${exp.filters.map(([c, v]) => `${c} = ${v}`).join(", ")})` : "");
    const m = engine.measures.get(exp.name.toLowerCase());
    if (!m) {
      results.push({ name, ok: false, message: `Define a measure named ${exp.name}, e.g. ${exp.name} = ...` });
      continue;
    }
    ref.addMeasure("__ref", exp.reference);
    const filters = (exp.filters || []).map(([c, v]) => { const { table, col } = parseColRef(c); return Engine.colFilter(table, col, v); });
    let problem = null;
    try {
      const contexts = [{ label: "the grand total", filters }];
      for (const by of exp.by || []) {
        const { table, col } = parseColRef(by);
        for (const v of ref.distinctValues(table, col, filters.filter((f) => f.table === table))) {
          contexts.push({ label: `${table}[${col}] = ${v}`, filters: filters.filter((f) => !(f.table === table && f.col === col)).concat([Engine.colFilter(table, col, v)]) });
        }
      }
      for (const c of contexts) {
        if (lab.ignoreTotal && c.label === "the grand total") continue;
        const want = ref.measure("__ref", c.filters);
        const got = engine.measure(m.name, c.filters);
        if (!close(got, want)) {
          problem = `For ${c.label}: expected ${fmtValue(want)}, got ${fmtValue(got)}.`;
          break;
        }
      }
    } catch (e) {
      if (!(e instanceof DaxError)) throw e;
      problem = `${e.message} ${e.hint || ""}`.trim();
    }
    results.push({ name, ok: !problem, message: problem || "Correct in every context the checker tried." });
  }

  for (const fn of lab.mustUse || []) {
    const ok = new RegExp(`\\b${fn}\\s*\\(`, "i").test(src);
    results.push({ name: `Uses ${fn}`, ok, message: ok ? "" : `This lab practises ${fn}. Rewrite your formula with it.` });
  }
  return { ok: results.every((r) => r.ok), results };
}

// Validate that a formula parses (used by the playground for quick feedback).
export function tryParse(text) {
  try { parse(text); return null; } catch (e) { return e.message; }
}

// ------------------------------------------------------------------------------------ Power Query

export function labQueries(lab) {
  const out = {};
  for (const [name, raw] of Object.entries(lab.queries)) out[name] = sourceTable(raw, { headers: !!lab.headers });
  return out;
}

export function makePqContext(lab, queries) {
  return {
    query(name) {
      if (!queries[name]) throw new Error(`Expression.Error: The import ${name} matches no exports.`);
      return queries[name];
    },
  };
}

export function checkPqLab(lab, steps) {
  const queries = labQueries(lab);
  const ctx = makePqContext(lab, queries);
  const want = runQuery({ source: queries[lab.main], steps: lab.solution }, ctx);
  if (want.error) throw new Error(`Lab ${lab.id} solution fails: ${want.error}`);
  const target = want.tables[want.tables.length - 1];
  const got = runQuery({ source: queries[lab.main], steps }, ctx);
  const results = [];
  if (got.error) {
    results.push({ name: `Step ${got.errorStep + 1} fails`, ok: false, message: got.error });
    return { ok: false, results, target };
  }
  const final = got.tables[got.tables.length - 1];
  const errCells = final.rows.flat().filter((v) => v && typeof v === "object" && "error" in v).length;
  if (errCells) results.push({ name: "No error cells", ok: false, message: `${errCells} cell(s) show Error. Fix the values before changing the type, or remove the errors.` });
  const cmp = compareTables(final, { ...target, types: lab.checkTypes ? target.types : undefined });
  results.push({ name: "Result matches the target table", ok: cmp.ok, message: cmp.ok ? "Same columns, types and rows as the target." : cmp.problems.join(" ") });
  for (const t of lab.mustUse || []) {
    const ok = steps.some((s) => s.type === t);
    results.push({ name: `Uses the ${t} step`, ok, message: ok ? "" : `This lab practises the ${t} step.` });
  }
  return { ok: results.every((r) => r.ok), results, target };
}

// ---------------------------------------------------------------------------------------- Model

// rels: [{ from: "Sales[ProductKey]", to: "Product[ProductKey]", card: "many-to-one"|"one-to-many"|"one-to-one"|"many-to-many", dir: "single"|"both" }]
export function checkModelLab(lab, rels, dateTable) {
  const results = [];
  const norm = (r) => (r.card === "one-to-many" ? { ...r, from: r.to, to: r.from, card: "many-to-one" } : r);
  const mine = rels.filter((r) => r.from && r.to).map(norm);
  const used = new Set();
  for (const e of lab.expected) {
    const name = `${e.from} → ${e.to}`;
    const k = mine.findIndex((r) => (r.from === e.from && r.to === e.to) || (r.from === e.to && r.to === e.from));
    if (k < 0) { results.push({ name, ok: false, message: "This relationship is missing." }); continue; }
    used.add(k);
    const r = mine[k];
    if (r.from !== e.from || r.card !== "many-to-one") {
      results.push({ name, ok: false, message: `The key is unique in ${e.to.split("[")[0]} and repeats in ${e.from.split("[")[0]}, so this is many-to-one from ${e.from.split("[")[0]} to ${e.to.split("[")[0]}.` });
    } else if (r.dir !== "single") {
      results.push({ name, ok: false, message: "Use a single cross-filter direction: dimension filters fact. Bidirectional filters make models ambiguous and slow." });
    } else {
      results.push({ name, ok: true, message: "Many-to-one, single direction." });
    }
  }
  mine.forEach((r, k) => {
    if (!used.has(k)) results.push({ name: `${r.from} → ${r.to}`, ok: false, message: "This relationship is not needed in a star schema: dimensions only connect to the fact table." });
  });
  if (lab.dateTable) {
    const ok = dateTable === lab.dateTable;
    results.push({ name: "Date table marked", ok, message: ok ? "Time intelligence will use 'Date'[Date]." : `Mark ${lab.dateTable} as the date table.` });
  }
  return { ok: results.every((r) => r.ok), results };
}

export function checkClassifyLab(lab, answers) {
  const results = lab.items.map((it, i) => ({
    name: it.name,
    ok: answers[i] === it.answer,
    message: answers[i] === it.answer ? it.answer : answers[i] ? `Not ${answers[i]}. Look at what one row describes: an event with numbers to add up, or a thing you filter and group by?` : "Choose an answer.",
  }));
  return { ok: results.every((r) => r.ok), results };
}

// --------------------------------------------------------------------------------------- Visuals

export function checkVisualLab(lab, choice) {
  const results = [];
  const e = lab.expected;
  results.push({
    name: "Visual type",
    ok: e.visual.includes(choice.visual),
    message: e.visual.includes(choice.visual)
      ? choice.visual === lab.best ? "Best choice." : `Works. A ${lab.best} chart is the usual first choice for this question.`
      : "This visual does not answer the question well. Think about what the question compares: time, categories, or one number.",
  });
  results.push({ name: "Axis / category", ok: e.axis.includes(choice.axis || ""), message: e.axis.includes(choice.axis || "") ? "" : e.axis[0] ? `Put ${e.axis[0]} on the axis.` : "A card shows one number: leave the axis empty." });
  results.push({ name: "Value", ok: e.measure.includes(choice.measure), message: e.measure.includes(choice.measure) ? "" : `Use [${e.measure[0]}] as the value.` });
  return { ok: results.every((r) => r.ok), results };
}
