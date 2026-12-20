// A small DAX engine for learning. It evaluates a useful subset of DAX over the sample star schema
// with real filter context, row context, context transition and relationship propagation, so the
// behaviour learners see here is the behaviour they will see in Power BI Desktop.
//
// Supported: measures and calculated columns; VAR/RETURN; operators (+ - * / ^ & comparisons, &&, ||, IN,
// NOT); aggregations, X-iterators, CALCULATE/CALCULATETABLE with boolean, table, ALL/REMOVEFILTERS,
// ALLEXCEPT and KEEPFILTERS arguments; FILTER, VALUES, DISTINCT, ALL, RELATED, RELATEDTABLE, TOPN, RANKX;
// time intelligence on the marked date table (TOTALYTD, DATESYTD, DATESMTD, SAMEPERIODLASTYEAR, DATEADD,
// PREVIOUSMONTH, PREVIOUSYEAR); logic and a few text/math/date helpers.
// Not supported: bidirectional relationships, USERELATIONSHIP, multi-column table filters, ALLSELECTED.

export class DaxError extends Error {
  constructor(message, hint) {
    super(message);
    this.name = "DaxError";
    this.hint = hint || "";
  }
}

// ---------------------------------------------------------------------------------------------- lexer

const OPS = ["&&", "||", "<=", ">=", "<>", "==", "+", "-", "*", "/", "^", "&", "=", "<", ">", "(", ")", ",", "{", "}"];

export function tokenize(src) {
  const toks = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (src.startsWith("//", i) || src.startsWith("--", i)) {
      while (i < n && src[i] !== "\n") i++;
      continue;
    }
    if (src.startsWith("/*", i)) {
      const end = src.indexOf("*/", i + 2);
      i = end < 0 ? n : end + 2;
      continue;
    }
    const start = i;
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] || ""))) {
      while (i < n && /[0-9.]/.test(src[i])) i++;
      if (/[eE]/.test(src[i] || "") && /[-+0-9]/.test(src[i + 1] || "")) {
        i += 2;
        while (i < n && /[0-9]/.test(src[i])) i++;
      }
      toks.push({ k: "num", v: Number(src.slice(start, i)), pos: start });
      continue;
    }
    if (c === '"') {
      let s = "";
      i++;
      for (;;) {
        if (i >= n) throw new DaxError("A text value is missing its closing quote \".");
        if (src[i] === '"') {
          if (src[i + 1] === '"') { s += '"'; i += 2; continue; }
          i++;
          break;
        }
        s += src[i++];
      }
      toks.push({ k: "str", v: s, pos: start });
      continue;
    }
    if (c === "'") {
      let s = "";
      i++;
      for (;;) {
        if (i >= n) throw new DaxError("A table name is missing its closing quote '.");
        if (src[i] === "'") {
          if (src[i + 1] === "'") { s += "'"; i += 2; continue; }
          i++;
          break;
        }
        s += src[i++];
      }
      toks.push({ k: "qtable", v: s, pos: start });
      continue;
    }
    if (c === "[") {
      let s = "";
      i++;
      for (;;) {
        if (i >= n) throw new DaxError("A column or measure name is missing its closing bracket ].");
        if (src[i] === "]") {
          if (src[i + 1] === "]") { s += "]"; i += 2; continue; }
          i++;
          break;
        }
        s += src[i++];
      }
      toks.push({ k: "bracket", v: s.trim(), pos: start });
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      while (i < n && /[A-Za-z0-9_.]/.test(src[i])) i++;
      toks.push({ k: "ident", v: src.slice(start, i), pos: start });
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (op) {
      toks.push({ k: "op", v: op, pos: start });
      i += op.length;
      continue;
    }
    throw new DaxError(`Unexpected character "${c}".`);
  }
  toks.push({ k: "eof", v: "", pos: n });
  return toks;
}

// --------------------------------------------------------------------------------------------- parser

export function parse(src) {
  const toks = tokenize(src);
  let p = 0;
  const peek = (o = 0) => toks[p + o];
  const next = () => toks[p++];
  const isOp = (v) => peek().k === "op" && peek().v === v;
  const isKw = (v) => peek().k === "ident" && peek().v.toUpperCase() === v;
  const expectOp = (v) => {
    if (!isOp(v)) {
      const t = peek();
      throw new DaxError(t.k === "eof" ? `The formula ends too early: "${v}" is missing.` : `Expected "${v}" but found "${t.v}".`);
    }
    return next();
  };

  function parseExpr() {
    if (isKw("VAR")) return parseVar();
    return parseOr();
  }
  function parseVar() {
    const vars = [];
    while (isKw("VAR")) {
      next();
      const nameTok = next();
      if (nameTok.k !== "ident") throw new DaxError("VAR must be followed by a variable name.");
      expectOp("=");
      vars.push({ name: nameTok.v, e: parseExpr() });
    }
    if (!isKw("RETURN")) throw new DaxError("Every VAR block needs a RETURN.", "Write VAR x = ... then RETURN x.");
    next();
    return { t: "var", vars, ret: parseExpr() };
  }
  function parseOr() {
    let l = parseAnd();
    while (isOp("||")) { next(); l = { t: "bin", op: "||", l, r: parseAnd() }; }
    return l;
  }
  function parseAnd() {
    let l = parseNot();
    while (isOp("&&")) { next(); l = { t: "bin", op: "&&", l, r: parseNot() }; }
    return l;
  }
  function parseNot() {
    if (isKw("NOT") && !(peek(1).k === "op" && peek(1).v === "(")) {
      next();
      return { t: "un", op: "NOT", e: parseNot() };
    }
    return parseCmp();
  }
  function parseCmp() {
    let l = parseConcat();
    for (;;) {
      if (peek().k === "op" && ["=", "==", "<>", "<", ">", "<=", ">="].includes(peek().v)) {
        const op = next().v;
        l = { t: "bin", op, l, r: parseConcat() };
      } else if (isKw("IN")) {
        next();
        l = { t: "in", l, r: parseConcat() };
      } else return l;
    }
  }
  function parseConcat() {
    let l = parseAdd();
    while (isOp("&")) { next(); l = { t: "bin", op: "&", l, r: parseAdd() }; }
    return l;
  }
  function parseAdd() {
    let l = parseMul();
    while (isOp("+") || isOp("-")) { const op = next().v; l = { t: "bin", op, l, r: parseMul() }; }
    return l;
  }
  function parseMul() {
    let l = parseSign();
    while (isOp("*") || isOp("/")) { const op = next().v; l = { t: "bin", op, l, r: parseSign() }; }
    return l;
  }
  function parseSign() {
    if (isOp("-") || isOp("+")) {
      const op = next().v;
      const e = parseSign();
      return op === "-" ? { t: "un", op: "-", e } : e;
    }
    return parsePow();
  }
  function parsePow() {
    const l = parsePrimary();
    if (isOp("^")) { next(); return { t: "bin", op: "^", l, r: parseSign() }; }
    return l;
  }
  function parsePrimary() {
    const t = next();
    if (t.k === "num") return { t: "num", v: t.v };
    if (t.k === "str") return { t: "str", v: t.v };
    if (t.k === "bracket") return { t: "ref", name: t.v };
    if (t.k === "qtable") {
      if (peek().k === "bracket") return { t: "col", table: t.v, col: next().v };
      return { t: "name", name: t.v, quoted: true };
    }
    if (t.k === "op" && t.v === "(") {
      const e = parseExpr();
      expectOp(")");
      return e;
    }
    if (t.k === "op" && t.v === "{") {
      const items = [];
      if (!isOp("}")) {
        items.push(parseExpr());
        while (isOp(",")) { next(); items.push(parseExpr()); }
      }
      expectOp("}");
      return { t: "set", items };
    }
    if (t.k === "ident") {
      if (peek().k === "bracket" && peek().pos === t.pos + t.v.length) return { t: "col", table: t.v, col: next().v };
      if (isOp("(")) {
        next();
        const args = [];
        if (!isOp(")")) {
          args.push(parseArg());
          while (isOp(",")) { next(); args.push(parseArg()); }
        }
        expectOp(")");
        return { t: "call", fn: t.v.toUpperCase(), args };
      }
      const up = t.v.toUpperCase();
      if (up === "TRUE" || up === "FALSE") return { t: "bool", v: up === "TRUE" };
      return { t: "name", name: t.v };
    }
    if (t.k === "eof") throw new DaxError("The formula ends too early.");
    throw new DaxError(`Unexpected "${t.v}".`);
  }
  function parseArg() {
    if (isOp(",") || isOp(")")) return { t: "empty" };
    return parseExpr();
  }

  const ast = parseExpr();
  if (peek().k !== "eof") {
    throw new DaxError(`Unexpected "${peek().v}" after the end of the formula.`, "Check for a missing operator or an extra bracket.");
  }
  return ast;
}

// A definition line: "Total Sales = SUM(Sales[Amount])", "Total Sales := ...", or "Sales[Margin] = ...".
export function parseDefinition(text) {
  const src = text.trim();
  let m = src.match(/^(?:'([^']+)'|([A-Za-z_][A-Za-z0-9_]*))\s*\[([^\]]+)\]\s*:?=\s*([\s\S]+)$/);
  if (m) return { kind: "column", table: m[1] || m[2], name: m[3].trim(), expr: m[4] };
  m = src.match(/^\[?([^=\[\]:]+?)\]?\s*:?=\s*([\s\S]+)$/);
  if (m && !/[()"]/.test(m[1])) return { kind: "measure", name: m[1].trim(), expr: m[2] };
  return { kind: "expression", name: "", expr: src };
}

// ------------------------------------------------------------------------------------------- values

const BLANK = null;
const isBlank = (v) => v === null || v === undefined;
const isTable = (v) => v && typeof v === "object" && (v.kind === "base" || v.kind === "cols");

function toNum(v) {
  if (isBlank(v)) return 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim() !== "" && !isNaN(Number(v))) return Number(v);
  throw new DaxError(`Cannot convert the text "${v}" to a number.`);
}
function toBool(v) {
  if (isBlank(v)) return false;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") {
    if (v.toUpperCase() === "TRUE") return true;
    if (v.toUpperCase() === "FALSE" || v === "") return false;
  }
  throw new DaxError(`Cannot use "${v}" as TRUE/FALSE.`);
}
function toStr(v) {
  if (isBlank(v)) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  return String(v);
}
function compare(a, b) {
  if (isBlank(a) && isBlank(b)) return 0;
  if (isBlank(a)) a = typeof b === "string" ? "" : typeof b === "boolean" ? false : 0;
  if (isBlank(b)) b = typeof a === "string" ? "" : typeof a === "boolean" ? false : 0;
  if (typeof a === "boolean") a = a ? 1 : 0;
  if (typeof b === "boolean") b = b ? 1 : 0;
  if (typeof a === "number" && typeof b === "number") return a < b ? -1 : a > b ? 1 : 0;
  const sa = String(a), sb = String(b);
  if (typeof a === "string" && typeof b === "string") {
    const la = sa.toLowerCase(), lb = sb.toLowerCase(); // DAX text comparison is case-insensitive
    return la < lb ? -1 : la > lb ? 1 : 0;
  }
  throw new DaxError(`DAX comparison operations do not support comparing a number with text ("${sa}" and "${sb}").`,
    "Compare numbers with numbers and text with text, e.g. Date[Year] = 2026, not \"2026\".");
}

// ------------------------------------------------------------------------------------------- engine

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export class Engine {
  constructor(model) {
    this.model = model;
    this.measures = new Map(); // lower-case name -> { name, text, ast }
    this.calc = {}; // table -> { col -> values[] }
    this.sortBy = { "Date[Month]": "MonthNum" };
    this.steps = 0;
  }

  // ---- model helpers
  tableNames() { return Object.keys(this.model.tables); }
  resolveTable(name) {
    const found = this.tableNames().find((t) => t.toLowerCase() === String(name).toLowerCase());
    if (!found) throw new DaxError(`Cannot find table '${name}'.`, `Tables in this model: ${this.tableNames().join(", ")}.`);
    return found;
  }
  columns(table) {
    const rows = this.model.tables[table];
    const base = rows.length ? Object.keys(rows[0]) : [];
    return base.concat(Object.keys(this.calc[table] || {}));
  }
  resolveColumn(table, col) {
    const t = this.resolveTable(table);
    const c = this.columns(t).find((x) => x.toLowerCase() === col.toLowerCase());
    if (!c) {
      throw new DaxError(`Column '${col}' in table '${t}' cannot be found.`, `Columns of ${t}: ${this.columns(t).join(", ")}.`);
    }
    return { table: t, col: c };
  }
  value(table, i, col) {
    const calc = this.calc[table];
    if (calc && calc[col]) return calc[col][i];
    return this.model.tables[table][i][col];
  }
  isDateKey(table, col) {
    const d = this.model.dateTable;
    return d && d.table === table && d.col === col;
  }

  // ---- definitions
  addMeasure(name, exprText) {
    const ast = parse(exprText);
    const key = name.trim().toLowerCase();
    if (this.tableNames().some((t) => this.columns(t).some((c) => c.toLowerCase() === key))) {
      // Allowed in DAX, but confusing for learners: say so rather than silently shadowing.
    }
    this.measures.set(key, { name: name.trim(), text: exprText, ast });
    return this.measures.get(key);
  }
  removeMeasure(name) { this.measures.delete(name.trim().toLowerCase()); }
  addColumn(table, name, exprText) {
    const t = this.resolveTable(table);
    const ast = parse(exprText);
    const n = this.model.tables[t].length;
    const values = new Array(n);
    this.calc[t] = this.calc[t] || {};
    delete this.calc[t][name];
    for (let i = 0; i < n; i++) {
      const v = this.eval(ast, { filters: [], rows: [{ kind: "base", table: t, i }], vars: null, depth: 0 });
      if (isTable(v)) throw new DaxError("A calculated column must return a single value, not a table.");
      values[i] = v;
    }
    this.calc[t][name] = values;
    return values;
  }

  define(text, defaultTable) {
    const d = parseDefinition(text);
    if (d.kind === "column") {
      this.addColumn(d.table, d.name, d.expr);
      return d;
    }
    if (d.kind === "measure") {
      if (defaultTable) {
        this.addColumn(defaultTable, d.name, d.expr);
        return { ...d, kind: "column", table: defaultTable };
      }
      this.addMeasure(d.name, d.expr);
      return d;
    }
    throw new DaxError("Give your formula a name, like: Total Sales = SUM(Sales[Quantity]).");
  }

  // ---- public evaluation
  evaluate(exprOrAst, filters = []) {
    const ast = typeof exprOrAst === "string" ? parse(exprOrAst) : exprOrAst;
    this.steps = 0;
    return this.eval(ast, { filters, rows: [], vars: null, depth: 0 });
  }
  measure(name, filters = []) {
    const m = this.measures.get(name.toLowerCase());
    if (!m) throw new DaxError(`The measure [${name}] does not exist.`);
    this.steps = 0;
    return this.eval(m.ast, { filters, rows: [], vars: null, depth: 0, stack: [m.name.toLowerCase()] });
  }

  // Filters for "Table[Col] = value", as a matrix row header or slicer would create them.
  static colFilter(table, col, values) {
    return { kind: "col", table, col, set: new Set(Array.isArray(values) ? values : [values]) };
  }

  // Distinct values of a column, visible under the given filters, sorted the way a visual would sort them.
  distinctValues(table, col, filters = []) {
    const { table: t, col: c } = this.resolveColumn(table, col);
    const idx = this.visible(t, filters);
    const seen = new Map();
    for (const i of idx) {
      const v = this.value(t, i, c);
      if (!seen.has(v)) seen.set(v, i);
    }
    const sortCol = this.sortBy[`${t}[${c}]`];
    const vals = [...seen.keys()];
    if (sortCol) vals.sort((a, b) => compare(this.value(t, seen.get(a), sortCol), this.value(t, seen.get(b), sortCol)));
    else vals.sort((a, b) => (isBlank(a) ? 1 : isBlank(b) ? -1 : compare(a, b)));
    return vals;
  }

  // A matrix: one row per value of rowCol, one column per measure, plus a total row.
  matrix({ rows: rowCol, measures, filters = [] }) {
    const out = { rows: [], total: null, measures };
    const evalAll = (f) => measures.map((m) => {
      const v = this.measure(m, f);
      if (isTable(v)) throw new DaxError(`The measure [${m}] returns a table. A measure must return a single value.`);
      return v;
    });
    if (rowCol) {
      const { table, col } = this.resolveColumn(rowCol.table, rowCol.col);
      const keep = filters;
      for (const v of this.distinctValues(table, col, keep.filter((f) => f.table === table))) {
        const f = keep.filter((x) => !(x.kind === "col" && x.table === table && x.col === col)).concat([Engine.colFilter(table, col, v)]);
        const vals = evalAll(f);
        if (vals.every(isBlank)) continue;
        out.rows.push({ key: v, values: vals });
      }
    }
    out.total = evalAll(filters);
    return out;
  }

  // ---- filter propagation
  visible(table, filters, seen = new Set()) {
    const rows = this.model.tables[table];
    let idx = null;
    for (const f of filters) {
      if (f.table !== table) continue;
      const src = idx || rows.map((_, i) => i);
      if (f.kind === "rows") idx = src.filter((i) => f.idx.has(i));
      else idx = src.filter((i) => f.set.has(this.value(table, i, f.col)));
    }
    if (!idx) idx = rows.map((_, i) => i);
    seen.add(table);
    for (const r of this.model.relationships) {
      if (r.from !== table || seen.has(r.to)) continue;
      if (!this.touches(r.to, filters, new Set(seen))) continue;
      const dimIdx = this.visible(r.to, filters, new Set(seen));
      const keys = new Set(dimIdx.map((i) => this.value(r.to, i, r.toCol)));
      idx = idx.filter((i) => keys.has(this.value(table, i, r.fromCol)));
    }
    return idx;
  }
  touches(table, filters, seen) {
    if (filters.some((f) => f.table === table)) return true;
    seen.add(table);
    return this.model.relationships.some((r) => r.from === table && !seen.has(r.to) && this.touches(r.to, filters, seen));
  }

  // ---- row context helpers
  rowValue(ctx, table, col) {
    for (let k = ctx.rows.length - 1; k >= 0; k--) {
      const r = ctx.rows[k];
      if (r.kind === "base" && r.table === table) return { found: true, v: this.value(table, r.i, col) };
      if (r.kind === "cols") {
        const j = r.cols.findIndex((c) => c.table === table && c.col === col);
        if (j >= 0) return { found: true, v: r.values[j] };
      }
    }
    return { found: false };
  }
  related(ctx, table, col) {
    for (let k = ctx.rows.length - 1; k >= 0; k--) {
      const r = ctx.rows[k];
      if (r.kind !== "base") continue;
      const v = this.followRelated(r.table, r.i, table, col, new Set());
      if (v.found) return v.v;
    }
    throw new DaxError(`RELATED(${table}[${col}]) needs a row context on a table that is related to ${table}.`,
      "Use RELATED inside a calculated column or an iterator like SUMX over the many-side table (e.g. Sales).");
  }
  followRelated(fromTable, i, table, col, seen) {
    if (fromTable === table) return { found: true, v: this.value(table, i, col) };
    seen.add(fromTable);
    for (const r of this.model.relationships) {
      if (r.from !== fromTable || seen.has(r.to)) continue;
      const key = this.value(fromTable, i, r.fromCol);
      const j = this.model.tables[r.to].findIndex((row, jj) => this.value(r.to, jj, r.toCol) === key);
      if (j < 0) {
        if (r.to === table) return { found: true, v: BLANK };
        continue;
      }
      const v = this.followRelated(r.to, j, table, col, seen);
      if (v.found) return v;
    }
    return { found: false };
  }

  // Context transition: every row context becomes an equivalent filter.
  transition(ctx) {
    let filters = ctx.filters;
    for (const r of ctx.rows) {
      if (r.kind === "base") {
        filters = filters.filter((f) => f.table !== r.table).concat([{ kind: "rows", table: r.table, idx: new Set([r.i]) }]);
      } else {
        r.cols.forEach((c, j) => {
          filters = this.replaceCol(filters, c.table, c.col).concat([Engine.colFilter(c.table, c.col, r.values[j])]);
        });
      }
    }
    return filters;
  }
  replaceCol(filters, table, col) {
    if (this.isDateKey(table, col)) return filters.filter((f) => f.table !== table);
    return filters.filter((f) => !(f.table === table && (f.kind === "rows" || f.col === col)));
  }

  // ---- table helpers
  baseTable(table, filters) {
    return { kind: "base", table, idx: this.visible(table, filters) };
  }
  tableRows(tbl) {
    if (tbl.kind === "base") return tbl.idx.map((i) => ({ kind: "base", table: tbl.table, i }));
    return tbl.rows.map((values) => ({ kind: "cols", cols: tbl.cols, values }));
  }
  tableSize(tbl) { return tbl.kind === "base" ? tbl.idx.length : tbl.rows.length; }
  scalarFromTable(tbl) {
    const n = this.tableSize(tbl);
    if (tbl.kind === "cols" && tbl.cols.length === 1) {
      if (n === 0) return BLANK;
      if (n === 1) return tbl.rows[0][0];
    }
    throw new DaxError("A table of multiple values was supplied where a single value was expected.",
      "Wrap the table in an aggregation (SUM, MAX, COUNTROWS...) or use SELECTEDVALUE for a single selected value.");
  }
  colArg(ctx, node, fn) {
    if (!node || node.t !== "col") throw new DaxError(`${fn} expects a column reference like Sales[Quantity].`);
    return this.resolveColumn(node.table, node.col);
  }
  columnValues(ctx, node, fn) {
    const { table, col } = this.colArg(ctx, node, fn);
    return this.visible(table, ctx.filters).map((i) => this.value(table, i, col));
  }

  // Turn a CALCULATE filter argument into a function that edits the filter list.
  filterArg(ctx, node) {
    if (node.t === "call" && (node.fn === "ALL" || node.fn === "REMOVEFILTERS")) {
      return (filters) => this.removeFilters(filters, node.args);
    }
    if (node.t === "call" && node.fn === "ALLEXCEPT") {
      const tname = this.tableArgName(node.args[0]);
      const keep = node.args.slice(1).map((a) => this.colArg(ctx, a, "ALLEXCEPT"));
      return (filters) => filters.filter((f) => f.table !== tname || (f.kind === "col" && keep.some((k) => k.col === f.col)));
    }
    if (node.t === "call" && node.fn === "KEEPFILTERS") {
      const inner = this.filterArg(ctx, node.args[0]);
      return (filters) => filters.concat(inner([]));
    }
    const cols = [];
    collectColumns(node, cols);
    const isPredicate = node.t === "bin" || node.t === "in" || node.t === "un" || node.t === "bool";
    if (isPredicate) {
      const distinct = [...new Map(cols.map((c) => {
        const r = this.resolveColumn(c.table, c.col);
        return [`${r.table}[${r.col}]`, r];
      })).values()];
      if (distinct.length !== 1) {
        throw new DaxError("A filter argument of CALCULATE can only use one column, e.g. Product[Color] = \"Red\".",
          "To filter on several columns or on a measure, use FILTER(table, condition) as the argument.");
      }
      const { table, col } = distinct[0];
      const all = this.distinctValues(table, col, []);
      const keep = all.filter((v) => toBool(this.eval(node, { ...ctx, rows: ctx.rows.concat([{ kind: "cols", cols: [{ table, col }], values: [v] }]) })));
      const f = Engine.colFilter(table, col, keep);
      return (filters) => this.replaceCol(filters, table, col).concat([f]);
    }
    const tbl = this.eval(node, ctx);
    if (!isTable(tbl)) throw new DaxError("A CALCULATE filter must be a condition like Product[Color] = \"Red\" or a table expression.");
    return this.filterFromTable(tbl);
  }
  filterFromTable(tbl) {
    if (tbl.kind === "base") {
      const f = { kind: "rows", table: tbl.table, idx: new Set(tbl.idx) };
      return (filters) => filters.filter((x) => x.table !== tbl.table).concat([f]);
    }
    if (tbl.cols.length !== 1) throw new DaxError("This sandbox supports table filters with one column only.");
    const { table, col } = tbl.cols[0];
    const f = Engine.colFilter(table, col, tbl.rows.map((r) => r[0]));
    return (filters) => this.replaceCol(filters, table, col).concat([f]);
  }
  removeFilters(filters, args) {
    if (!args.length || args[0].t === "empty") return [];
    let out = filters;
    for (const a of args) {
      if (a.t === "col") {
        const { table, col } = this.resolveColumn(a.table, a.col);
        out = this.replaceCol(out, table, col);
      } else {
        const t = this.tableArgName(a);
        out = out.filter((f) => f.table !== t);
      }
    }
    return out;
  }
  tableArgName(node) {
    if (node && node.t === "name") return this.resolveTable(node.name);
    throw new DaxError("Expected a table name here, e.g. Sales or 'Product'.");
  }

  // ---- date helpers
  dateCol(ctx, node, fn) {
    const { table, col } = this.colArg(ctx, node, fn);
    if (!this.isDateKey(table, col)) {
      throw new DaxError(`${fn} needs the date column of the marked date table: ${this.model.dateTable.table}[${this.model.dateTable.col}].`,
        "Time intelligence works on a continuous date table. Use 'Date'[Date], not Sales[OrderDate].");
    }
    return { table, col };
  }
  visibleDates(ctx, table, col) {
    return this.visible(table, ctx.filters).map((i) => this.value(table, i, col)).sort();
  }
  allDates(table, col) {
    return this.model.tables[table].map((_, i) => this.value(table, i, col));
  }
  dateTable(table, col, dates) {
    return { kind: "cols", cols: [{ table, col }], rows: dates.map((d) => [d]) };
  }
  shiftDates(dates, n, unit, table, col) {
    const all = new Set(this.allDates(table, col));
    if (unit === "DAY") return dates.map((d) => addDays(d, n)).filter((d) => all.has(d));
    const months = unit === "YEAR" ? 12 * n : unit === "QUARTER" ? 3 * n : n;
    const set = new Set(dates);
    // Whole months stay whole months (DAX behaviour for month-end dates).
    const byMonth = new Map();
    for (const d of dates) byMonth.set(d.slice(0, 7), (byMonth.get(d.slice(0, 7)) || 0) + 1);
    const out = [];
    for (const d of dates) {
      const [y, m, day] = d.split("-").map(Number);
      const tm = y * 12 + (m - 1) + months;
      const ty = Math.floor(tm / 12), tmo = (tm % 12) + 1;
      const last = daysInMonth(ty, tmo);
      const full = byMonth.get(d.slice(0, 7)) === daysInMonth(y, m);
      if (full && day === daysInMonth(y, m)) {
        for (let dd = Math.min(day, last); dd <= last; dd++) out.push(fmtDate(ty, tmo, dd));
      } else out.push(fmtDate(ty, tmo, Math.min(day, last)));
    }
    void set;
    return [...new Set(out)].filter((d) => all.has(d)).sort();
  }

  // ---- evaluator
  eval(node, ctx) {
    if (++this.steps > 3_000_000) throw new DaxError("This formula is doing too much work for the sandbox (possible infinite loop).");
    switch (node.t) {
      case "num": return node.v;
      case "str": return node.v;
      case "bool": return node.v;
      case "empty": return BLANK;
      case "set": {
        const vals = node.items.map((e) => this.eval(e, ctx));
        return { kind: "cols", cols: [{ table: "", col: "Value" }], rows: vals.map((v) => [v]) };
      }
      case "var": {
        let vars = ctx.vars;
        for (const v of node.vars) {
          const val = this.eval(v.e, { ...ctx, vars });
          vars = { name: v.name.toLowerCase(), val, parent: vars };
        }
        return this.eval(node.ret, { ...ctx, vars });
      }
      case "name": {
        for (let s = ctx.vars; s; s = s.parent) if (s.name === node.name.toLowerCase()) return s.val;
        const up = node.name.toUpperCase();
        if (up === "BLANK") return BLANK;
        if (["YEAR", "MONTH", "DAY", "QUARTER", "ASC", "DESC"].includes(up)) return up;
        const t = this.resolveTable(node.name);
        return this.baseTable(t, ctx.filters);
      }
      case "col": {
        const { table, col } = this.resolveColumn(node.table, node.col);
        const r = this.rowValue(ctx, table, col);
        if (r.found) return r.v;
        throw new DaxError(`A single value for column '${col}' in table '${table}' cannot be determined.`,
          `A measure has no "current row". Aggregate the column, e.g. SUM(${table}[${col}]), or iterate with SUMX(${table}, ...).`);
      }
      case "ref": {
        const key = node.name.toLowerCase();
        const m = this.measures.get(key);
        if (m) {
          const stack = ctx.stack || [];
          if (stack.includes(key)) throw new DaxError(`The measure [${m.name}] refers to itself (circular dependency).`);
          if (stack.length > 40) throw new DaxError("Measures are nested too deeply.");
          const filters = this.transition(ctx);
          return this.eval(m.ast, { filters, rows: [], vars: null, depth: ctx.depth + 1, stack: stack.concat([key]) });
        }
        // [Column] inside a row context of the table that owns it.
        for (let k = ctx.rows.length - 1; k >= 0; k--) {
          const r = ctx.rows[k];
          if (r.kind === "base") {
            const c = this.columns(r.table).find((x) => x.toLowerCase() === key);
            if (c) return this.value(r.table, r.i, c);
          } else {
            const j = r.cols.findIndex((c) => c.col.toLowerCase() === key);
            if (j >= 0) return r.values[j];
          }
        }
        throw new DaxError(`[${node.name}] is not a measure, and there is no row context with a column of that name.`,
          `Define the measure first, or write the column with its table, e.g. Sales[${node.name}].`);
      }
      case "un": {
        const v = this.eval(node.e, ctx);
        if (node.op === "-") return isBlank(v) ? BLANK : -toNum(v);
        return !toBool(v);
      }
      case "in": {
        const v = this.scalar(this.eval(node.l, ctx));
        const set = this.eval(node.r, ctx);
        if (!isTable(set)) throw new DaxError("IN expects a list on its right, like {\"Red\", \"Blue\"}.");
        return this.tableRows(set).some((r) => compare(v, r.kind === "cols" ? r.values[0] : null) === 0);
      }
      case "bin": return this.binary(node, ctx);
      case "call": return this.call(node, ctx);
      default: throw new DaxError("Unsupported expression.");
    }
  }
  scalar(v) { return isTable(v) ? this.scalarFromTable(v) : v; }

  binary(node, ctx) {
    const { op } = node;
    if (op === "&&") return toBool(this.scalar(this.eval(node.l, ctx))) && toBool(this.scalar(this.eval(node.r, ctx)));
    if (op === "||") return toBool(this.scalar(this.eval(node.l, ctx))) || toBool(this.scalar(this.eval(node.r, ctx)));
    const a = this.scalar(this.eval(node.l, ctx));
    const b = this.scalar(this.eval(node.r, ctx));
    switch (op) {
      case "+": return isBlank(a) && isBlank(b) ? BLANK : toNum(a) + toNum(b);
      case "-": return isBlank(a) && isBlank(b) ? BLANK : toNum(a) - toNum(b);
      case "*": return isBlank(a) || isBlank(b) ? BLANK : toNum(a) * toNum(b);
      case "/": {
        if (isBlank(a) && isBlank(b)) return BLANK;
        if (toNum(b) === 0) {
          if (toNum(a) === 0) return NaN;
          return toNum(a) > 0 ? Infinity : -Infinity;
        }
        return toNum(a) / toNum(b);
      }
      case "^": return isBlank(a) ? BLANK : Math.pow(toNum(a), toNum(b));
      case "&": return toStr(a) + toStr(b);
      case "=": return compare(a, b) === 0;
      case "==": return isBlank(a) || isBlank(b) ? isBlank(a) && isBlank(b) : compare(a, b) === 0;
      case "<>": return compare(a, b) !== 0;
      case "<": return compare(a, b) < 0;
      case ">": return compare(a, b) > 0;
      case "<=": return compare(a, b) <= 0;
      case ">=": return compare(a, b) >= 0;
    }
    throw new DaxError(`Unknown operator ${op}.`);
  }

  iterate(ctx, tableNode, fn, each) {
    const tbl = this.eval(tableNode, ctx);
    if (!isTable(tbl)) throw new DaxError(`The first argument of ${fn} must be a table, e.g. ${fn}(Sales, ...).`);
    return this.tableRows(tbl).map((r) => each({ ...ctx, rows: ctx.rows.concat([r]) }));
  }

  call(node, ctx) {
    const { fn, args } = node;
    const A = (k) => args[k] && args[k].t !== "empty" ? this.scalar(this.eval(args[k], ctx)) : BLANK;
    const need = (min, max = min) => {
      if (args.length < min || args.length > max) {
        throw new DaxError(`${fn} expects ${min === max ? min : `${min} to ${max}`} argument${max === 1 ? "" : "s"}, but got ${args.length}.`);
      }
    };
    const nums = (vals) => vals.filter((v) => !isBlank(v) && typeof v !== "string").map(toNum);

    switch (fn) {
      // ----- aggregations
      case "SUM": { need(1); const v = nums(this.columnValues(ctx, args[0], fn)); return v.length ? v.reduce((s, x) => s + x, 0) : BLANK; }
      case "AVERAGE": { need(1); const v = nums(this.columnValues(ctx, args[0], fn)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : BLANK; }
      case "MIN": case "MAX": {
        need(1, 2);
        let v;
        if (args.length === 2) v = [A(0), A(1)].filter((x) => !isBlank(x));
        else v = this.columnValues(ctx, args[0], fn).filter((x) => !isBlank(x));
        if (!v.length) return BLANK;
        return v.reduce((m, x) => (fn === "MIN" ? (compare(x, m) < 0 ? x : m) : (compare(x, m) > 0 ? x : m)));
      }
      case "COUNT": { need(1); const v = this.columnValues(ctx, args[0], fn).filter((x) => typeof x === "number" || (typeof x === "string" && DATE_RE.test(x))); return v.length || BLANK; }
      case "COUNTA": { need(1); const v = this.columnValues(ctx, args[0], fn).filter((x) => !isBlank(x)); return v.length || BLANK; }
      case "COUNTBLANK": { need(1); const v = this.columnValues(ctx, args[0], fn).filter((x) => isBlank(x) || x === ""); return v.length || BLANK; }
      case "DISTINCTCOUNT": { need(1); const v = new Set(this.columnValues(ctx, args[0], fn)); return v.size || BLANK; }
      case "COUNTROWS": {
        need(0, 1);
        const tbl = args.length ? this.eval(args[0], ctx) : null;
        if (!isTable(tbl)) throw new DaxError("COUNTROWS expects a table, e.g. COUNTROWS(Sales).");
        return this.tableSize(tbl) || BLANK;
      }

      // ----- iterators
      case "SUMX": case "AVERAGEX": case "MINX": case "MAXX": case "COUNTX": {
        need(2);
        const vals = this.iterate(ctx, args[0], fn, (c) => this.scalar(this.eval(args[1], c))).filter((v) => !isBlank(v));
        if (fn === "COUNTX") return vals.length || BLANK;
        const n = nums(vals);
        if (!n.length) return BLANK;
        if (fn === "SUMX") return n.reduce((s, x) => s + x, 0);
        if (fn === "AVERAGEX") return n.reduce((s, x) => s + x, 0) / n.length;
        return fn === "MINX" ? Math.min(...n) : Math.max(...n);
      }
      case "CONCATENATEX": {
        need(2, 3);
        const sep = args[2] ? toStr(A(2)) : "";
        return this.iterate(ctx, args[0], fn, (c) => toStr(this.scalar(this.eval(args[1], c)))).join(sep);
      }
      case "RANKX": {
        need(2, 5);
        const vals = this.iterate(ctx, args[0], fn, (c) => this.scalar(this.eval(args[1], c)));
        const value = args[2] && args[2].t !== "empty" ? A(2) : this.scalar(this.eval(args[1], ctx));
        const order = args[3] && args[3].t !== "empty" ? toStr(A(3)).toUpperCase() : "DESC";
        const asc = order === "ASC" || order === "1" || order === "TRUE";
        if (isBlank(value)) return BLANK;
        const better = vals.filter((v) => !isBlank(v) && (asc ? compare(v, value) < 0 : compare(v, value) > 0));
        return 1 + better.length;
      }

      // ----- filter functions
      case "CALCULATE": case "CALCULATETABLE": {
        if (!args.length) throw new DaxError(`${fn} needs an expression as its first argument.`);
        const edits = args.slice(1).filter((a) => a.t !== "empty").map((a) => this.filterArg(ctx, a));
        let filters = this.transition(ctx);
        // ALL/REMOVEFILTERS first, then the other filters (DAX applies modifiers before filters).
        const isMod = (a) => a.t === "call" && ["ALL", "REMOVEFILTERS", "ALLEXCEPT"].includes(a.fn);
        args.slice(1).filter((a) => a.t !== "empty").forEach((a, k) => { if (isMod(a)) filters = edits[k](filters); });
        args.slice(1).filter((a) => a.t !== "empty").forEach((a, k) => { if (!isMod(a)) filters = edits[k](filters); });
        const v = this.eval(args[0], { ...ctx, filters, rows: [] });
        if (fn === "CALCULATE" && isTable(v)) return this.scalarFromTable(v);
        if (fn === "CALCULATETABLE" && !isTable(v)) throw new DaxError("CALCULATETABLE expects a table expression.");
        return v;
      }
      case "FILTER": {
        need(2);
        const tbl = this.eval(args[0], ctx);
        if (!isTable(tbl)) throw new DaxError("The first argument of FILTER must be a table.");
        if (tbl.kind === "base") {
          const idx = tbl.idx.filter((i) => toBool(this.scalar(this.eval(args[1], { ...ctx, rows: ctx.rows.concat([{ kind: "base", table: tbl.table, i }]) }))));
          return { kind: "base", table: tbl.table, idx };
        }
        const rows = tbl.rows.filter((values) => toBool(this.scalar(this.eval(args[1], { ...ctx, rows: ctx.rows.concat([{ kind: "cols", cols: tbl.cols, values }]) }))));
        return { ...tbl, rows };
      }
      case "ALL": case "REMOVEFILTERS": {
        if (fn === "REMOVEFILTERS") throw new DaxError("REMOVEFILTERS can only be used as a CALCULATE filter argument.");
        need(1, 9);
        if (args[0].t === "col") {
          const cols = args.map((a) => this.colArg(ctx, a, fn));
          const t = cols[0].table;
          const seen = new Map();
          this.model.tables[t].forEach((_, i) => {
            const vals = cols.map((c) => this.value(t, i, c.col));
            const k = JSON.stringify(vals);
            if (!seen.has(k)) seen.set(k, vals);
          });
          return { kind: "cols", cols, rows: [...seen.values()] };
        }
        const t = this.tableArgName(args[0]);
        return { kind: "base", table: t, idx: this.model.tables[t].map((_, i) => i) };
      }
      case "ALLEXCEPT": throw new DaxError("ALLEXCEPT can only be used as a CALCULATE filter argument in this sandbox.");
      case "KEEPFILTERS": throw new DaxError("KEEPFILTERS can only be used as a CALCULATE filter argument.");
      case "VALUES": case "DISTINCT": {
        need(1);
        if (args[0].t === "col") {
          const { table, col } = this.colArg(ctx, args[0], fn);
          return { kind: "cols", cols: [{ table, col }], rows: this.distinctValues(table, col, ctx.filters).map((v) => [v]) };
        }
        const t = this.eval(args[0], ctx);
        if (!isTable(t)) throw new DaxError(`${fn} expects a column or a table.`);
        return t;
      }
      case "SELECTEDVALUE": {
        need(1, 2);
        const { table, col } = this.colArg(ctx, args[0], fn);
        const r = this.rowValue(ctx, table, col);
        if (r.found) return r.v;
        const vals = this.distinctValues(table, col, ctx.filters);
        return vals.length === 1 ? vals[0] : (args[1] ? A(1) : BLANK);
      }
      case "HASONEVALUE": {
        need(1);
        const { table, col } = this.colArg(ctx, args[0], fn);
        return this.distinctValues(table, col, ctx.filters).length === 1;
      }
      case "ISFILTERED": {
        need(1);
        const { table, col } = this.colArg(ctx, args[0], fn);
        return ctx.filters.some((f) => f.table === table && (f.kind === "rows" || f.col === col));
      }
      case "RELATED": {
        need(1);
        const { table, col } = this.colArg(ctx, args[0], fn);
        return this.related(ctx, table, col);
      }
      case "RELATEDTABLE": {
        need(1);
        const t = this.tableArgName(args[0]);
        return this.baseTable(t, this.transition(ctx));
      }
      case "TOPN": {
        need(3, 4);
        const n = toNum(A(0));
        const tbl = this.eval(args[1], ctx);
        if (!isTable(tbl)) throw new DaxError("The second argument of TOPN must be a table.");
        const rows = this.tableRows(tbl).map((r) => ({ r, v: this.scalar(this.eval(args[2], { ...ctx, rows: ctx.rows.concat([r]) })) }));
        const asc = args[3] ? ["ASC", "1"].includes(toStr(A(3)).toUpperCase()) : false;
        rows.sort((x, y) => (asc ? compare(x.v, y.v) : compare(y.v, x.v)));
        let cut = rows.slice(0, n);
        if (rows.length > n && n > 0) cut = rows.filter((x) => (asc ? compare(x.v, rows[n - 1].v) <= 0 : compare(x.v, rows[n - 1].v) >= 0));
        if (tbl.kind === "base") return { kind: "base", table: tbl.table, idx: cut.map((x) => x.r.i) };
        return { ...tbl, rows: cut.map((x) => x.r.values) };
      }

      // ----- time intelligence
      case "DATESYTD": case "DATESMTD": case "DATESQTD": {
        need(1);
        const { table, col } = this.dateCol(ctx, args[0], fn);
        const vis = this.visibleDates(ctx, table, col);
        if (!vis.length) return this.dateTable(table, col, []);
        const last = vis[vis.length - 1];
        const [y, m] = last.split("-").map(Number);
        const start = fn === "DATESYTD" ? fmtDate(y, 1, 1) : fn === "DATESMTD" ? fmtDate(y, m, 1) : fmtDate(y, 3 * Math.floor((m - 1) / 3) + 1, 1);
        return this.dateTable(table, col, this.allDates(table, col).filter((d) => d >= start && d <= last).sort());
      }
      case "TOTALYTD": case "TOTALMTD": case "TOTALQTD": {
        need(2);
        const inner = { t: "call", fn: fn.replace("TOTAL", "DATES"), args: [args[1]] };
        return this.call({ t: "call", fn: "CALCULATE", args: [args[0], inner] }, ctx);
      }
      case "SAMEPERIODLASTYEAR": {
        need(1);
        const { table, col } = this.dateCol(ctx, args[0], fn);
        return this.dateTable(table, col, this.shiftDates(this.visibleDates(ctx, table, col), -1, "YEAR", table, col));
      }
      case "DATEADD": {
        need(3);
        const { table, col } = this.dateCol(ctx, args[0], fn);
        const n = toNum(A(1));
        const unit = toStr(this.eval(args[2], ctx)).toUpperCase();
        if (!["DAY", "MONTH", "QUARTER", "YEAR"].includes(unit)) throw new DaxError("DATEADD's third argument must be DAY, MONTH, QUARTER or YEAR.");
        return this.dateTable(table, col, this.shiftDates(this.visibleDates(ctx, table, col), n, unit, table, col));
      }
      case "PREVIOUSMONTH": case "PREVIOUSYEAR": {
        need(1);
        const { table, col } = this.dateCol(ctx, args[0], fn);
        const vis = this.visibleDates(ctx, table, col);
        if (!vis.length) return this.dateTable(table, col, []);
        const [y, m] = vis[0].split("-").map(Number);
        const prefix = fn === "PREVIOUSMONTH" ? (m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`) : String(y - 1);
        return this.dateTable(table, col, this.allDates(table, col).filter((d) => d.startsWith(prefix)).sort());
      }

      // ----- logic
      case "IF": {
        need(2, 3);
        return toBool(A(0)) ? A(1) : (args[2] ? A(2) : BLANK);
      }
      case "SWITCH": {
        if (args.length < 3) throw new DaxError("SWITCH expects an expression, then value/result pairs, then an optional else result.");
        const v = A(0);
        let k = 1;
        for (; k + 1 < args.length; k += 2) {
          if (compare(v, A(k)) === 0) return A(k + 1);
        }
        return k < args.length ? A(k) : BLANK;
      }
      case "AND": need(2); return toBool(A(0)) && toBool(A(1));
      case "OR": need(2); return toBool(A(0)) || toBool(A(1));
      case "NOT": need(1); return !toBool(A(0));
      case "TRUE": return true;
      case "FALSE": return false;
      case "BLANK": need(0); return BLANK;
      case "ISBLANK": need(1); return isBlank(A(0));
      case "COALESCE": {
        for (let k = 0; k < args.length; k++) { const v = A(k); if (!isBlank(v)) return v; }
        return BLANK;
      }
      case "IFERROR": {
        need(2);
        try { const v = A(0); return typeof v === "number" && !isFinite(v) ? A(1) : v; } catch (e) { if (e instanceof DaxError) return A(1); throw e; }
      }

      // ----- math
      case "DIVIDE": {
        need(2, 3);
        const a = A(0), b = A(1);
        if (isBlank(b) || toNum(b) === 0) return args[2] ? A(2) : BLANK;
        if (isBlank(a)) return BLANK;
        return toNum(a) / toNum(b);
      }
      case "ROUND": { need(2); const f = Math.pow(10, toNum(A(1))); const v = A(0); return isBlank(v) ? BLANK : Math.round(toNum(v) * f) / f; }
      case "ABS": { need(1); const v = A(0); return isBlank(v) ? BLANK : Math.abs(toNum(v)); }
      case "INT": { need(1); const v = A(0); return isBlank(v) ? BLANK : Math.floor(toNum(v)); }

      // ----- text
      case "UPPER": need(1); return toStr(A(0)).toUpperCase();
      case "LOWER": need(1); return toStr(A(0)).toLowerCase();
      case "LEN": need(1); return toStr(A(0)).length;
      case "LEFT": need(2); return toStr(A(0)).slice(0, toNum(A(1)));
      case "RIGHT": { need(2); const s = toStr(A(0)); return s.slice(Math.max(0, s.length - toNum(A(1)))); }
      case "CONCATENATE": need(2); return toStr(A(0)) + toStr(A(1));
      case "FORMAT": {
        need(2);
        const v = A(0), f = toStr(A(1));
        if (isBlank(v)) return "";
        if (/^0(\.0+)?%$/.test(f)) return (toNum(v) * 100).toFixed((f.split(".")[1] || "%").length - 1) + "%";
        if (/^#,##0(\.0+)?$/.test(f)) return toNum(v).toLocaleString("en-US", { minimumFractionDigits: (f.split(".")[1] || "").length, maximumFractionDigits: (f.split(".")[1] || "").length });
        return toStr(v);
      }

      // ----- dates
      case "DATE": need(3); return fmtDate(toNum(A(0)), toNum(A(1)), toNum(A(2)));
      case "YEAR": case "MONTH": case "DAY": {
        need(1);
        const v = A(0);
        if (isBlank(v)) return BLANK;
        if (typeof v !== "string" || !DATE_RE.test(v)) throw new DaxError(`${fn} expects a date.`);
        const [y, m, d] = v.split("-").map(Number);
        return fn === "YEAR" ? y : fn === "MONTH" ? m : d;
      }
    }
    throw new DaxError(`The function ${fn} is not available in this sandbox.`,
      "The sandbox supports the functions taught in the lessons. Check the spelling, or see the function list in the playground.");
  }
}

function collectColumns(node, out) {
  if (!node || typeof node !== "object") return;
  if (node.t === "col") out.push(node);
  for (const k of ["l", "r", "e", "ret"]) if (node[k]) collectColumns(node[k], out);
  if (node.args) node.args.forEach((a) => collectColumns(a, out));
  if (node.items) node.items.forEach((a) => collectColumns(a, out));
  if (node.vars) node.vars.forEach((v) => collectColumns(v.e, out));
}

function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
function fmtDate(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toISOString().slice(0, 10);
}
function addDays(iso, n) {
  const dt = new Date(iso + "T00:00:00Z");
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

export const SUPPORTED_FUNCTIONS = [
  "SUM", "AVERAGE", "MIN", "MAX", "COUNT", "COUNTA", "COUNTBLANK", "DISTINCTCOUNT", "COUNTROWS",
  "SUMX", "AVERAGEX", "MINX", "MAXX", "COUNTX", "CONCATENATEX", "RANKX",
  "CALCULATE", "CALCULATETABLE", "FILTER", "ALL", "REMOVEFILTERS", "ALLEXCEPT", "KEEPFILTERS", "VALUES", "DISTINCT",
  "SELECTEDVALUE", "HASONEVALUE", "ISFILTERED", "RELATED", "RELATEDTABLE", "TOPN",
  "TOTALYTD", "TOTALMTD", "TOTALQTD", "DATESYTD", "DATESMTD", "DATESQTD", "SAMEPERIODLASTYEAR", "DATEADD", "PREVIOUSMONTH", "PREVIOUSYEAR",
  "IF", "SWITCH", "AND", "OR", "NOT", "TRUE", "FALSE", "BLANK", "ISBLANK", "COALESCE", "IFERROR",
  "DIVIDE", "ROUND", "ABS", "INT", "UPPER", "LOWER", "LEN", "LEFT", "RIGHT", "CONCATENATE", "FORMAT", "DATE", "YEAR", "MONTH", "DAY",
];

export { isBlank, isTable, compare };
