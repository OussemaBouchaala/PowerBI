// A DAX engine for learning: real filter context, row context and context transition over the sample star schema.
//
// One idea carries most of it. A table can read the columns of every table it points to with a many-to-one
// relationship (DAX calls this the expanded table), so Sales sees Product, Customer and Date. A filter applies to
// every table that can see its columns, and that alone is how filters travel from a dimension to a fact.
//
// A filter is { cols: [{ table, col }], rows: [[value, ...]] }. The pseudo-column "#" is a row's position: a filter
// made from a whole table (FILTER(Product, ...)) is a filter on "#" of every table it can see.

import { DaxError, parse, readDefinition, splitDefinitions } from "./parse.js";
import { BLANK, isBlank, isDate, toNum, toBool, toStr, compare, addDays, daysBetween } from "./values.js";
import { FUNCTIONS } from "./functions.js";

const MAX_STEPS = 3_000_000;
const same = (a, b) => a.table === b.table && a.col === b.col;
const key = (v) => (typeof v === "string" ? v.toLowerCase() : v ?? null);
const keyOf = (vals) => (vals.length === 1 ? key(vals[0]) : JSON.stringify(vals.map(key)));
const distinctRows = (rows) => [...new Map(rows.map((r) => [keyOf(r), r])).values()];

export const colFilter = (table, col, ...values) => ({ cols: [{ table, col }], rows: values.map((v) => [v]) });
export const isTable = (v) => Boolean(v && v.rows);

/** "Date[Year]" -> { table, col } */
export const readRef = (s) => { const [, table, col] = s.match(/^'?([^'[]+)'?\[([^\]]+)\]/); return { table, col }; };
/** "Date[Year]:2026;Customer[City]:Sfax" -> filters */
export const readFilters = (s) => (s ? s.split(";") : []).map((f) => {
  const { table, col } = readRef(f), v = f.slice(f.indexOf("]:") + 2);
  return colFilter(table, col, /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v);
});

/** A model plus `code`. The definitions of `base` come first; one the code defines again is left out. */
export function build(model, code, base = "") {
  const id = (text) => { try { const d = readDefinition(text); return `${d.table}[${d.name}]`.toLowerCase(); } catch { return null; } };
  const texts = splitDefinitions(code), own = new Set(texts.map(id)), engine = new Engine(model);
  engine.define(splitDefinitions(base).filter((text) => !own.has(id(text))));
  return { engine, ...engine.define(texts) };
}

// The filters left once the columns matching `hit` are taken out of each of them.
const without = (filters, hit) => filters.flatMap((f) => {
  const ks = [...f.cols.keys()].filter((k) => !hit(f.cols[k]));
  if (ks.length === f.cols.length) return [f];
  return ks.length ? [{ cols: ks.map((k) => f.cols[k]), rows: f.rows.map((r) => ks.map((k) => r[k])) }] : [];
});

const context = (filters, links) => ({ filters, links, seen: {} });

export class Engine {
  constructor(model) {
    this.model = model;
    this.measures = new Map(); // lower-case name -> { name, ast }
    this.calc = {}; // table -> { calculated column -> its values }
    this.links = this.link(model.relationships.filter((r) => !r.inactive));
    this.switched = new Map(); // inactive relationship -> the links when USERELATIONSHIP turns it on
  }

  // ---- model
  link(relationships) {
    const { tables } = this.model;
    return Object.fromEntries(Object.entries(tables).map(([name, rows]) => {
      const sees = { [name]: rows.map((_, i) => i) };
      for (const r of relationships) if (r.from === name) {
        const at = new Map(tables[r.to].map((row, j) => [row[r.toCol], j]));
        sees[r.to] = rows.map((row) => at.get(row[r.fromCol]) ?? -1);
      }
      return [name, sees];
    }));
  }
  columns(table) { return [...Object.keys(this.model.tables[table][0]), ...Object.keys(this.calc[table] || {})]; }
  value(table, i, col) {
    if (i < 0) return BLANK;
    const calc = this.calc[table]?.[col];
    return (calc ? calc[i] : this.model.tables[table][i][col]) ?? BLANK;
  }
  table(name) {
    const names = Object.keys(this.model.tables);
    const found = names.find((t) => t.toLowerCase() === name.toLowerCase());
    if (!found) throw new DaxError(`Cannot find table '${name}'.`, `Tables in this model: ${names.join(", ")}.`);
    return found;
  }
  column({ table, col }) {
    const t = this.table(table);
    const c = this.columns(t).find((x) => x.toLowerCase() === col.toLowerCase());
    if (!c) throw new DaxError(`Column '${col}' in table '${t}' cannot be found.`, `Columns of ${t}: ${this.columns(t).join(", ")}.`);
    return { table: t, col: c };
  }

  // ---- definitions
  addMeasure(name, expr) { this.measures.set(name.toLowerCase(), { name, ast: parse(expr) }); }
  addColumn(table, name, expr) {
    const t = this.table(table), ast = parse(expr);
    if (this.columns(t).some((c) => c.toLowerCase() === name.toLowerCase())) throw new DaxError(`The column '${name}' already exists in '${t}'.`, "Give your calculated column another name.");
    (this.calc[t] ??= {})[name] = this.model.tables[t].map((_, i) => this.scalar(this.eval(ast, this.start([], [{ table: t, i }]))));
  }
  /** Adds definitions to the model, measures first so a column can use any of them. Returns { defined, errors }. */
  define(texts) {
    const defined = [], errors = [];
    const attempt = (text, fn) => {
      try { return fn(); } catch (e) {
        if (!(e instanceof DaxError)) throw e;
        errors.push({ text, message: e.message, hint: e.hint });
      }
    };
    const defs = texts.map((text) => ({ text, d: attempt(text, () => readDefinition(text)) })).filter((x) => x.d);
    for (const { text, d } of defs) if (d.kind !== "column") attempt(text, () => { this.addMeasure(d.name, d.expr); defined.push(d); });
    for (const { text, d } of defs) if (d.kind === "column") attempt(text, () => { this.addColumn(d.table, d.name, d.expr); defined.push({ ...d, table: this.table(d.table) }); });
    return { defined, errors };
  }

  // ---- results
  start(filters, rows = [], view = {}) {
    this.steps = 0;
    return { fc: context(filters, this.links), rows, vars: {}, stack: [], view: { selected: filters, scope: [], ...view } };
  }
  evaluate(expr, filters = []) { return this.eval(parse(expr), this.start(filters)); }
  measure(name, filters = [], view) {
    const m = this.measures.get(name.toLowerCase());
    if (!m) throw new DaxError(`The measure [${name}] does not exist.`);
    const ctx = { ...this.start(filters, [], view), stack: [m.name] };
    this.log?.push({ measure: m.name, fc: ctx.fc });
    return this.eval(m.ast, ctx);
  }
  /** The visible values of a column, sorted as a visual sorts them. */
  distinctValues(ref, filters = []) { return this.distinct(this.column(ref), context(filters, this.links)); }
  /** One row per value of `by`, one cell per measure. The total is evaluated on its own, never added up. */
  matrix({ by, measures, filters = [] }) {
    const cells = (fs, scope = []) => measures.map((m) => this.scalar(this.measure(m, fs, { selected: filters, scope })));
    const col = by && this.column(by);
    const rows = !col ? [] : this.distinctValues(col, filters)
      .map((k) => ({ key: k, values: cells([...filters, colFilter(col.table, col.col, k)], [col]) }))
      .filter((r) => !r.values.every(isBlank));
    return { by: col, measures, rows, total: cells(filters) };
  }
  /** The filter context a number starts from and the one inside each CALCULATE it goes through: [{ measure, filters, read }]. */
  explain(name, filters = [], view) {
    this.log = [];
    try {
      const value = this.scalar(this.measure(name, filters, view));
      return { value, steps: this.log.map(({ measure, fc }) => ({ measure, filters: fc.filters, read: Object.entries(fc.seen).map(([t, idx]) => [t, idx.length]) })) };
    } finally { this.log = null; }
  }

  // ---- filter context
  visible(table, fc) {
    const sees = fc.links[table];
    return (fc.seen[table] ??= fc.filters.reduce((idx, f) => {
      const own = f.cols.findIndex((c) => c.table === table && c.col === "#"); // a row's position decides everything else
      const ks = own >= 0 ? [own] : [...f.cols.keys()].filter((k) => sees[f.cols[k].table]);
      if (!ks.length) return idx;
      const allowed = new Set(f.rows.map((r) => keyOf(ks.map((k) => r[k]))));
      const read = ks.map((k) => { const { table: t, col } = f.cols[k], at = sees[t]; return col === "#" ? (i) => at[i] : (i) => this.value(t, at[i], col); });
      return idx.filter((i) => allowed.has(keyOf(read.map((get) => get(i)))));
    }, sees[table]));
  }
  distinct({ table, col }, fc) {
    const first = new Map();
    for (const i of this.visible(table, fc)) { const k = key(this.value(table, i, col)); if (!first.has(k)) first.set(k, i); }
    const order = this.model.sortBy?.[`${table}[${col}]`] || col;
    return [...first.values()].sort((a, b) => compare(this.value(table, a, order), this.value(table, b, order))).map((i) => this.value(table, i, col));
  }
  // Context transition: every column of each current row becomes a filter.
  transition({ fc, rows }) {
    if (!rows.length) return fc;
    let { filters } = fc;
    for (const r of rows) {
      const sees = r.table && Object.keys(fc.links[r.table]);
      const cols = sees ? sees.flatMap((table) => this.columns(table).map((col) => ({ table, col }))) : r.cols.filter((c) => c.table);
      filters = without(filters, (c) => (sees ? sees.includes(c.table) : cols.some((x) => same(x, c))))
        .concat(cols.map((c) => colFilter(c.table, c.col, this.cell(r, c, fc.links))));
    }
    return context(filters, fc.links);
  }
  // What one CALCULATE argument does: the column filters it clears, the filters it adds, the relationships it switches.
  edit(node, ctx) {
    const { fn, args = [] } = node;
    const covers = (list) => {
      const hits = list.map((a) => (a.t === "col" ? (c) => same(c, this.column(a)) : ((sees) => (c) => c.table in sees)(ctx.fc.links[this.tableName(a)])));
      return (c) => !hits.length || hits.some((h) => h(c));
    };
    switch (fn) {
      case "ALL": case "REMOVEFILTERS": return { clears: covers(args) };
      case "ALLEXCEPT": { const inside = covers(args.slice(0, 1)), kept = covers(args.slice(1)); return { clears: (c) => inside(c) && !kept(c) }; }
      case "ALLSELECTED": { const hit = covers(args); return { clears: hit, adds: without(ctx.view.selected, (c) => !hit(c)) }; }
      case "KEEPFILTERS": return { adds: this.edit(args[0], ctx).adds };
      case "USERELATIONSHIP": return { links: this.activate(args) };
      case "CROSSFILTER": return { both: args.slice(0, 2).map((a) => this.column(a).table) };
    }
    const f = this.isPredicate(node) ? this.predicate(node, ctx) : this.filterOf(this.tableOf(node, ctx, "A CALCULATE filter"), ctx.fc.links);
    const { dateTable: d } = this.model;
    // A new filter replaces the old ones on its columns; one on the date key replaces every filter of the date table.
    return { adds: [f], clears: (c) => f.cols.some((x) => x.table === c.table && (x.col === "#" || x.col === c.col || (d.table === x.table && d.col === x.col))) };
  }
  modify(ctx, args) {
    const edits = args.filter((a) => a.t !== "empty").map((a) => this.edit(a, ctx)); // evaluated outside, before anything changes
    let { filters, links } = this.transition(ctx);
    for (const e of edits) { if (e.clears) filters = without(filters, e.clears); links = e.links || links; }
    let fc = context(filters.concat(edits.flatMap((e) => e.adds || [])), links);
    for (const { both } of edits) if (both) { // CROSSFILTER(..., BOTH): the fact's visible rows filter the dimension too
      const [fact, dim] = links[both[0]][both[1]] ? both : both.toReversed();
      fc = context([...fc.filters, colFilter(dim, "#", ...this.visible(fact, fc).map((i) => links[fact][dim][i]))], links);
    }
    if (this.log && !ctx.rows.length && !ctx.inner) this.log.push({ measure: ctx.stack.at(-1), fc });
    return { ...ctx, fc, rows: [] };
  }
  isPredicate(node) { return ["bin", "in", "not"].includes(node.t) || ["NOT", "AND", "OR", "ISBLANK", "CONTAINSSTRING"].includes(node.fn); }
  // Category = "Bikes" is short for FILTER(ALL(Product[Category]), Product[Category] = "Bikes").
  predicate(node, ctx) {
    const cols = [];
    (function walk(n) {
      if (n.t === "ref") throw new DaxError(`A True/False filter cannot use the measure [${n.name}].`, "Compare a measure row by row with FILTER(table, condition) instead.");
      if (n.t === "col") cols.push(n);
      if (n.t === "call" && FUNCTIONS[n.fn]?.params[0] === "column") return; // MAX(T[c]) is a value, not a filtered column
      [n.l, n.r, n.e, ...(n.args || []), ...(n.items || [])].forEach((x) => x && walk(x));
    })(node);
    const refs = distinctRows(cols.map((c) => this.column(c)).map((c) => [c.table, c.col])).map(([table, col]) => ({ table, col }));
    const tables = new Set(refs.map((c) => c.table));
    if (tables.size !== 1) {
      throw new DaxError(tables.size ? "A True/False filter can only use columns of one table." : "A True/False filter must compare a column, e.g. Product[Color] = \"Red\".",
        "Use one filter argument per table, or FILTER(table, condition).");
    }
    const { table } = refs[0];
    const rows = distinctRows(this.links[table][table].map((i) => refs.map((c) => this.value(table, i, c.col))));
    return { cols: refs, rows: rows.filter((vals) => toBool(this.scalar(this.eval(node, { ...ctx, rows: [...ctx.rows, { cols: refs, vals }] })))) };
  }
  filterOf(tbl, links) {
    if (tbl.table) {
      const sees = Object.entries(links[tbl.table]);
      return { cols: sees.map(([table]) => ({ table, col: "#" })), rows: tbl.rows.map((r) => sees.map(([, at]) => at[r.i])) };
    }
    const ks = [...tbl.cols.keys()].filter((k) => tbl.cols[k].table);
    if (!ks.length) throw new DaxError("This list has no link to the model, so it cannot filter it.", "Give it one with TREATAS({...}, Table[Column]), or write Table[Column] IN {...}.");
    return { cols: ks.map((k) => tbl.cols[k]), rows: tbl.rows.map((r) => ks.map((k) => r.vals[k])) };
  }
  activate([a, b]) {
    const cols = [this.column(a), this.column(b)], { relationships } = this.model;
    const joins = (r) => [[0, 1], [1, 0]].some(([x, y]) => same(cols[x], { table: r.from, col: r.fromCol }) && same(cols[y], { table: r.to, col: r.toCol }));
    const chosen = relationships.find(joins);
    if (!chosen) throw new DaxError("USERELATIONSHIP needs two columns that already have a relationship.", "In this model: USERELATIONSHIP(Sales[ShipDate], 'Date'[Date]).");
    if (!this.switched.has(chosen)) this.switched.set(chosen, this.link([...relationships.filter((r) => !r.inactive && !(r.from === chosen.from && r.to === chosen.to)), chosen]));
    return this.switched.get(chosen);
  }

  // ---- tables: { table?, cols, rows }. A row is { table, i } in a model table, else { cols, vals }.
  base(table, idx) { return { table, cols: this.columns(table).map((col) => ({ table, col })), rows: idx.map((i) => ({ table, i })) }; }
  list(cols, rows) { return { cols, rows: rows.map((vals) => ({ cols, vals })) }; }
  cell(r, c, links) {
    if (!r.table) { const k = r.cols.findIndex((x) => same(x, c)); return k < 0 ? undefined : r.vals[k]; }
    const at = links[r.table][c.table];
    return at && this.value(c.table, at[r.i], c.col);
  }
  tableName(node) {
    if (node?.t !== "name") throw new DaxError("Expected a table name here, e.g. Sales or 'Product'.");
    return this.table(node.name);
  }
  tableOf(node, ctx, who) {
    const v = this.eval(node, ctx);
    if (!isTable(v)) throw new DaxError(`${who} must be a table, e.g. Sales, VALUES(...) or FILTER(...).`);
    return v;
  }
  /** A table value as { head, rows } of plain values. */
  grid(tbl) {
    return {
      head: tbl.cols.map((c) => (c.table ? `${c.table}[${c.col}]` : c.col)),
      rows: tbl.rows.map((r) => tbl.cols.map((c) => this.cell(r, c, this.links))),
    };
  }
  scalar(v) {
    if (!isTable(v)) return v;
    if (!v.table && v.cols.length === 1 && v.rows.length < 2) return v.rows[0]?.vals[0] ?? BLANK;
    throw new DaxError("A table of multiple values was supplied where a single value was expected.",
      "Wrap the table in an aggregation (COUNTROWS, SUMX, MAXX...), or use SELECTEDVALUE for a single selected value.");
  }

  // ---- expressions. ctx: { fc: filter context, rows: row contexts (innermost last), vars, stack: measures being read, view }
  eval(node, ctx) {
    if (++this.steps > MAX_STEPS) throw new DaxError("This formula does too much work for the sandbox.", "An iterator inside an iterator over Sales is the usual cause.");
    const val = (n) => this.scalar(this.eval(n, ctx));
    switch (node.t) {
      case "lit": return node.v;
      case "empty": return BLANK;
      case "neg": { const v = val(node.e); return isBlank(v) ? BLANK : -toNum(v); }
      case "not": return !toBool(val(node.e));
      case "bin": return this.binary(node, val, ctx);
      case "set": return this.list([{ table: "", col: "Value" }], node.items.map((n) => [val(n)]));
      case "var": {
        const vars = { ...ctx.vars };
        for (const v of node.vars) vars[v.name] = this.eval(v.e, { ...ctx, vars: { ...vars } });
        return this.eval(node.e, { ...ctx, vars });
      }
      case "name": {
        const name = node.name.toLowerCase();
        if (Object.hasOwn(ctx.vars, name)) return ctx.vars[name];
        if (/^(day|month|quarter|year|asc|desc|both|dense|skip)$/.test(name)) return name.toUpperCase();
        const t = this.table(node.name);
        return this.base(t, this.visible(t, ctx.fc));
      }
      case "col": {
        const c = (node.at ??= this.column(node));
        for (const r of ctx.rows.toReversed()) {
          const v = r.table && r.table !== c.table ? undefined : this.cell(r, c, ctx.fc.links);
          if (v !== undefined) return v;
        }
        throw new DaxError(`A single value for column '${c.col}' in table '${c.table}' cannot be determined.`,
          `A measure has no "current row". Aggregate the column, e.g. SUM(${c.table}[${c.col}]), or iterate with SUMX(${c.table}, ...).`);
      }
      case "ref": return this.reference(node, ctx);
      case "call": {
        const f = FUNCTIONS[node.fn];
        if (!f) {
          const near = Object.keys(FUNCTIONS).filter((n) => n.startsWith(node.fn.slice(0, 3)));
          throw new DaxError(`The function ${node.fn} is not available in this sandbox.`, near.length ? `Did you mean ${near.slice(0, 4).join(", ")}?` : "Check the spelling, or open the function list next to the sandbox.");
        }
        const n = node.args.length;
        if (n < f.min || n > f.max) throw new DaxError(`${f.signature} was given ${n} argument${n === 1 ? "" : "s"}.`, f.help);
        return f.run(this, ctx, node.args);
      }
    }
  }
  // [Name] is a measure, or a column of the current row.
  reference({ name }, ctx) {
    const m = this.measures.get(name.toLowerCase());
    if (m) {
      if (ctx.stack.includes(m.name)) throw new DaxError(`The measure [${m.name}] refers to itself (circular dependency).`);
      return this.eval(m.ast, { ...ctx, fc: this.transition(ctx), rows: [], vars: {}, stack: [...ctx.stack, m.name], inner: ctx.inner || ctx.rows.length > 0 });
    }
    for (const r of ctx.rows.toReversed()) {
      const cols = r.table ? this.columns(r.table).map((col) => ({ table: r.table, col })) : r.cols;
      const c = cols.find((x) => x.col.toLowerCase() === name.toLowerCase());
      if (c) return this.cell(r, c, ctx.fc.links);
    }
    throw new DaxError(`[${name}] is not a measure, and there is no row context with a column of that name.`,
      `Define the measure first, or write the column with its table, e.g. Sales[${name}].`);
  }
  binary({ op, l, r }, val, ctx) {
    if (op === "&&") return toBool(val(l)) && toBool(val(r));
    if (op === "||") return toBool(val(l)) || toBool(val(r));
    const a = val(l);
    if (op === "IN") return this.tableOf(r, ctx, "The right side of IN").rows.some((row) => compare(a, row.vals?.[0] ?? BLANK) === 0);
    const b = val(r);
    if (op === "&") return toStr(a) + toStr(b);
    if (op === "==") return isBlank(a) === isBlank(b) && compare(a, b) === 0;
    if ("=<>".includes(op[0])) { const c = compare(a, b); return { "=": c === 0, "<>": c !== 0, "<": c < 0, ">": c > 0, "<=": c <= 0, ">=": c >= 0 }[op]; }
    if (isBlank(a) && isBlank(b)) return BLANK;
    if (isDate(a) && op !== "*" && op !== "/") return isDate(b) ? daysBetween(b, a) : addDays(a, op === "-" ? -toNum(b) : toNum(b));
    if ("*/^".includes(op) && (isBlank(a) || (op === "*" && isBlank(b)))) return BLANK;
    const x = toNum(a), y = toNum(b);
    return { "+": x + y, "-": x - y, "*": x * y, "/": x / y, "^": x ** y }[op];
  }
}
