// A small Power Query: a query is a source table and a list of applied steps. Every step knows what it does to the
// table and which M code Power Query writes for it, so learners click the same steps and read the M that results.
// A table is { columns: [name], types: { name: type }, rows: [[value]] }; a cell that failed is { error }.

import { PqError, isNull, isErr, show, parseM, evalM, proper, clean } from "./m.js";
import { iso, isDate, parts } from "../dax/values.js";

export const TYPES = { whole: "Whole number", number: "Decimal number", date: "Date", text: "Text", any: "Any" };
const M_TYPE = { whole: "Int64.Type", number: "type number", date: "type date", text: "type text", any: "type any" };
const FORMATS = {
  trim: ["Text.Trim", (s) => s.trim(), "Trimmed Text", "Trim (outer spaces)"],
  clean: ["Text.Clean", clean, "Cleaned Text", "Clean (invisible characters)"],
  proper: ["Text.Proper", proper, "Capitalized Each Word", "Capitalize Each Word"],
  upper: ["Text.Upper", (s) => s.toUpperCase(), "Uppercased Text", "UPPERCASE"],
  lower: ["Text.Lower", (s) => s.toLowerCase(), "Lowercased Text", "lowercase"],
};
const AGGREGATES = {
  "sum": ["List.Sum([@]), type nullable number", (ns) => ns.reduce((s, n) => s + n, 0), "number"],
  "average": ["List.Average([@]), type nullable number", (ns) => ns.reduce((s, n) => s + n, 0) / ns.length, "number"],
  "min": ["List.Min([@]), type nullable number", (ns) => ns.reduce((a, b) => (b < a ? b : a)), "number"],
  "max": ["List.Max([@]), type nullable number", (ns) => ns.reduce((a, b) => (b > a ? b : a)), "number"],
  "count rows": ["Table.RowCount(_), Int64.Type", null, "whole"],
  "count distinct": ["List.Count(List.Distinct([@])), Int64.Type", null, "whole"],
};
const JOINS = { "left outer": "LeftOuter", "inner": "Inner", "left anti": "LeftAnti" };
const COMPARE = {
  "equals": ["=", (a, b) => a === b],
  "does not equal": ["<>", (a, b) => a !== b],
  "is greater than": [">", (a, b) => a > b],
  "is greater than or equal to": [">=", (a, b) => a >= b],
  "is less than": ["<", (a, b) => a < b],
  "contains": ["Text.Contains", (a, b) => String(a).includes(b)],
  "is not null": [null, () => true],
  "is not blank": [null, (a) => a !== ""],
};

// ---- tables
const table = (columns, types, rows) => ({ columns, types: Object.fromEntries(columns.filter((c) => types[c]).map((c) => [c, types[c]])), rows });
const at = (t, col) => {
  const i = t.columns.indexOf(col);
  if (i < 0) throw new PqError(`Expression.Error: The column '${col}' of the table wasn't found.`);
  return i;
};
const project = (t, is) => table(is.map((i) => t.columns[i]), t.types, t.rows.map((r) => is.map((i) => r[i])));
const mapColumn = (t, col, f, type) => { const i = at(t, col); return table(t.columns, { ...t.types, ...(type && { [col]: type }) }, t.rows.map((r) => r.with(i, isErr(r[i]) ? r[i] : f(r[i])))); };
const where = (t, test) => ({ ...t, rows: t.rows.filter(test) });
const record = (t, r) => Object.fromEntries(t.columns.map((c, i) => [c, r[i]]));
const names = (x) => (Array.isArray(x) ? x : String(x || "").split(",").map((s) => s.trim()).filter(Boolean));
const unique = (name, taken, sep) => { let n = name, k = 1; while (taken.includes(n)) n = name + sep + k++; return n; };
const wanted = (v, message) => { if (!v || (Array.isArray(v) && !v.length)) throw new PqError(message); return v; };

/** Raw rows -> a table. Headers stay in the first row, under Column1..n, until they are promoted. */
export function sourceTable(raw, headers = false) {
  const width = Math.max(...raw.map((r) => r.length));
  const rows = raw.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? null));
  return headers ? table(rows[0].map(String), {}, rows.slice(1)) : table(rows[0].map((_, i) => `Column${i + 1}`), {}, rows);
}

/** Changes a value's type the way a French or Tunisian computer does: 31/12/2026 and 1 200,50 are understood. */
export function convert(v, type) {
  if (isNull(v) || isErr(v) || type === "any") return v;
  const s = String(v).trim();
  if (type === "text") return String(v);
  if (!s) return null;
  if (type === "date") {
    const [, y, m, d] = s.match(/^(\d{4})-(\d\d?)-(\d\d?)$/) || (s.match(/^(\d\d?)\/(\d\d?)\/(\d{4})$/) || []).toReversed().toSpliced(3, 0).reduce((a, x) => (a.push(x), a), [null]);
    const date = y && iso(+y, +m, +d);
    return date && +parts(date)[2] === +d ? date : { error: `DataFormat.Error: We couldn't parse the input provided as a Date value. Details: ${s}` };
  }
  const n = Number(s.replace(/\s/g, "").replace(/,(?=\d+$)/, "."));
  if (isNaN(n)) return { error: `DataFormat.Error: We couldn't convert to Number. Details: ${s}` };
  return type === "whole" ? Math.round(n) : n;
}

// ---- M code
const lit = (s) => (isNull(s) ? "null" : typeof s === "number" ? String(s) : `"${String(s).replaceAll('"', '""')}"`);
const lits = (xs) => `{${xs.map(lit).join(", ")}}`;
const ref = (name) => (/^[A-Za-z_]\w*$/.test(name) ? name : `#${lit(name)}`);
const isNumber = (type) => type === "whole" || type === "number";
// What was typed in a form, as a value of the column's type: "null" means null.
const typed = (s, type) => (s === "null" ? null : isNumber(type) && s !== "" ? Number(String(s).replace(",", ".")) : type === "date" ? convert(s, "date") : s ?? "");
const typedLit = (v, type) => (type === "date" && isDate(v) ? `#date(${parts(v).join(", ")})` : lit(v));

const step = (group, label, name, fields, run, m) => ({ group, label, name, fields, run, m });
const COL = ["col", "col", "Column"], COLS = (label) => ["cols", "cols", label];

/** Fields are [key, kind, label, options]; kinds: col, cols, text, number, select, query, otherCol, otherCols. */
export const STEPS = {
  promoteHeaders: step("Table", "Use first row as headers", "Promoted Headers", [],
    (t) => {
      wanted(t.rows.length, "There is no first row to promote.");
      const head = [];
      t.rows[0].forEach((v, i) => head.push(unique(isNull(v) || v === "" ? `Column${i + 1}` : String(v), head, "_")));
      return table(head, {}, t.rows.slice(1));
    },
    (t) => `Table.PromoteHeaders(${t}, [PromoteAllScalars=true])`),
  transpose: step("Table", "Transpose (swap rows and columns)", "Transposed Table", [],
    (t) => sourceTable(t.columns.map((_, i) => t.rows.map((r) => r[i]))),
    (t) => `Table.Transpose(${t})`),
  groupBy: step("Table", "Group by", "Grouped Rows",
    [["keys", "cols", "Group by"], ["op", "select", "Operation", Object.fromEntries(Object.keys(AGGREGATES).map((k) => [k, k]))], ["col", "col", "Column to aggregate (not needed to count rows)"], ["name", "text", "New column name"]],
    (t, p) => {
      const keys = wanted(p.keys, "Choose at least one column to group by.").map((c) => at(t, c));
      wanted(p.name, "Name the new column, e.g. Total Sales.");
      const [, f, type] = AGGREGATES[p.op], i = p.op === "count rows" ? 0 : at(t, p.col);
      const cell = (rows) => {
        if (p.op === "count rows") return rows.length;
        if (p.op === "count distinct") return new Set(rows.map((r) => r[i])).size;
        const vs = rows.map((r) => r[i]).filter((v) => !isNull(v));
        const text = vs.find((v) => typeof v === "string");
        return vs.find(isErr) || (text !== undefined && /sum|average/.test(p.op) ? { error: `Expression.Error: We cannot apply operator + to types Text and Text. Give '${p.col}' a number type before this step.` } : vs.length ? f(vs) : null);
      };
      const groups = Object.values(Object.groupBy(t.rows, (r) => JSON.stringify(keys.map((k) => r[k]))));
      return table([...p.keys, p.name], { ...t.types, [p.name]: type }, groups.map((rows) => [...keys.map((k) => rows[0][k]), cell(rows)]));
    },
    (t, p) => `Table.Group(${t}, ${lits(p.keys)}, {{${lit(p.name)}, each ${AGGREGATES[p.op][0].replace("@", p.col)}}})`),

  removeColumns: step("Columns", "Remove columns", "Removed Columns", [COLS("Columns to remove")],
    (t, p) => { const out = p.cols.map((c) => at(t, c)); return project(t, [...t.columns.keys()].filter((i) => !out.includes(i))); },
    (t, p) => `Table.RemoveColumns(${t}, ${lits(p.cols)})`),
  selectColumns: step("Columns", "Remove other columns", "Removed Other Columns", [COLS("Columns to keep")],
    (t, p) => project(t, p.cols.map((c) => at(t, c))),
    (t, p) => `Table.SelectColumns(${t}, ${lits(p.cols)})`),
  renameColumn: step("Columns", "Rename", "Renamed Columns", [COL, ["to", "text", "New name"]],
    (t, p) => {
      const i = at(t, p.col);
      wanted(p.to, "Type a new column name.");
      if (p.to !== p.col && t.columns.includes(p.to)) throw new PqError(`Expression.Error: The field '${p.to}' already exists in the record.`);
      return table(t.columns.with(i, p.to), { ...t.types, [p.to]: t.types[p.col] }, t.rows);
    },
    (t, p) => `Table.RenameColumns(${t}, {{${lit(p.col)}, ${lit(p.to)}}})`),
  changeType: step("Columns", "Change type", "Changed Type", [COL, ["to", "select", "New type", TYPES]],
    (t, p) => typesOf(p).reduce((out, [col, to]) => mapColumn(out, col, (v) => convert(v, to), to), t),
    (t, p) => `Table.TransformColumnTypes(${t}, {${typesOf(p).map(([col, to]) => `{${lit(col)}, ${M_TYPE[to]}}`).join(", ")}})`),
  splitColumn: step("Columns", "Split by delimiter", "Split Column by Delimiter", [COL, ["delimiter", "text", "Delimiter"], ["names", "text", "New names, comma separated (optional)"]],
    (t, p) => {
      const i = at(t, p.col), cells = t.rows.map((r) => (isNull(r[i]) ? [] : String(r[i]).split(wanted(p.delimiter, "Type the delimiter, e.g. a dash or a comma."))));
      const head = splitNames(p, Math.max(...cells.map((c) => c.length)));
      return table(t.columns.toSpliced(i, 1, ...head), t.types, t.rows.map((r, k) => r.toSpliced(i, 1, ...head.map((_, n) => cells[k][n] ?? null))));
    },
    (t, p, before, after) => `Table.SplitColumn(${t}, ${lit(p.col)}, Splitter.SplitTextByDelimiter(${lit(p.delimiter)}, QuoteStyle.Csv), ${lits(after.columns.slice(before.columns.indexOf(p.col), before.columns.indexOf(p.col) + 1 + after.columns.length - before.columns.length))})`),
  addColumn: step("Columns", "Add custom column", "Added Custom", [["name", "text", "New column name"], ["expr", "text", "M formula, e.g. [Quantity] * [Price]"]],
    (t, p) => {
      const ast = parseM(p.expr || "");
      const cell = (r) => { try { return evalM(ast, record(t, r)); } catch (e) { return { error: e.message }; } };
      return table([...t.columns, newName(t, wanted(p.name, "Name the new column."))], t.types, t.rows.map((r) => [...r, cell(r)]));
    },
    (t, p) => `Table.AddColumn(${t}, ${lit(p.name)}, each ${p.expr})`),
  addIndex: step("Columns", "Add index column", "Added Index", [],
    (t) => table([...t.columns, newName(t, "Index")], { ...t.types, Index: "whole" }, t.rows.map((r, i) => [...r, i + 1])),
    (t) => `Table.AddIndexColumn(${t}, "Index", 1, 1, Int64.Type)`),
  unpivot: step("Columns", "Unpivot other columns", "Unpivoted Other Columns", [["keep", "cols", "Columns to keep"], ["attr", "text", "Name for the old headers"], ["value", "text", "Name for the values"]],
    (t, p) => {
      const keep = names(p.keep).map((c) => at(t, c)), rest = [...t.columns.keys()].filter((i) => !keep.includes(i));
      const [attr, value] = [p.attr || "Attribute", p.value || "Value"];
      return table([...p.keep, attr, value], { ...t.types, [attr]: "text", [value]: undefined }, // nulls are dropped
        t.rows.flatMap((r) => rest.filter((i) => !isNull(r[i])).map((i) => [...keep.map((k) => r[k]), t.columns[i], r[i]])));
    },
    (t, p) => `Table.UnpivotOtherColumns(${t}, ${lits(names(p.keep))}, ${lit(p.attr || "Attribute")}, ${lit(p.value || "Value")})`),
  pivot: step("Columns", "Pivot column", "Pivoted Column", [["col", "col", "Column whose values become headers"], ["value", "col", "Values column"]],
    (t, p) => {
      const c = at(t, p.col), v = at(t, p.value), keys = [...t.columns.keys()].filter((i) => i !== c && i !== v);
      const head = [...new Set(t.rows.map((r) => String(r[c])))];
      const groups = Object.values(Object.groupBy(t.rows, (r) => JSON.stringify(keys.map((k) => r[k]))));
      const add = (rows) => rows.reduce((s, r) => (isNull(s) ? r[v] : s + r[v]), null);
      return table([...keys.map((k) => t.columns[k]), ...head], { ...t.types, ...Object.fromEntries(head.map((h) => [h, t.types[p.value]])) },
        groups.map((rows) => [...keys.map((k) => rows[0][k]), ...head.map((h) => add(rows.filter((r) => String(r[c]) === h)))]));
    },
    (t, p) => `Table.Pivot(${t}, List.Distinct(${t}[${p.col}]), ${lit(p.col)}, ${lit(p.value)}, List.Sum)`),

  filterRows: step("Rows", "Filter rows", "Filtered Rows", [COL, ["op", "select", "Keep rows where it", Object.fromEntries(Object.keys(COMPARE).map((k) => [k, k]))], ["value", "text", "Value"]],
    (t, p) => {
      const i = at(t, p.col), v = typed(p.value, t.types[p.col]), [, test] = COMPARE[p.op], failed = t.rows.find((r) => isErr(r[i]));
      if (failed) throw new PqError(`${failed[i].error}. Fix or remove the errors of '${p.col}' before filtering on it.`);
      return where(t, (r) => (isNull(r[i]) ? (p.op === "equals" && isNull(v)) || (p.op === "does not equal" && !isNull(v)) : test(r[i], v)));
    },
    (t, p, { types }) => {
      const c = `[${p.col}]`, v = typedLit(typed(p.value, types[p.col]), types[p.col]), [op] = COMPARE[p.op];
      return `Table.SelectRows(${t}, each ${op === "Text.Contains" ? `Text.Contains(${c}, ${v})` : op ? `${c} ${op} ${v}` : `${c} <> null${p.op === "is not blank" ? ` and ${c} <> ""` : ""}`})`;
    }),
  removeTopRows: step("Rows", "Remove top rows", "Removed Top Rows", [["n", "number", "Number of rows"]],
    (t, p) => ({ ...t, rows: t.rows.slice(Number(p.n) || 0) }),
    (t, p) => `Table.Skip(${t}, ${Number(p.n) || 0})`),
  removeBottomRows: step("Rows", "Remove bottom rows", "Removed Bottom Rows", [["n", "number", "Number of rows"]],
    (t, p) => ({ ...t, rows: t.rows.slice(0, t.rows.length - (Number(p.n) || 0)) }),
    (t, p) => `Table.RemoveLastN(${t}, ${Number(p.n) || 0})`),
  removeBlankRows: step("Rows", "Remove blank rows", "Removed Blank Rows", [],
    (t) => where(t, (r) => r.some((v) => !isNull(v) && v !== "")),
    (t) => `Table.SelectRows(${t}, each not List.IsEmpty(List.RemoveMatchingItems(Record.FieldValues(_), {"", null})))`),
  removeDuplicates: step("Rows", "Remove duplicates", "Removed Duplicates", [COLS("Based on (none = the whole row)")],
    (t, p) => {
      const by = p.cols?.length ? p.cols.map((c) => at(t, c)) : [...t.columns.keys()], seen = new Set();
      return where(t, (r) => { const k = JSON.stringify(by.map((i) => r[i])); return !seen.has(k) && seen.add(k); }); // exact: "Tunis" and "tunis" differ
    },
    (t, p) => `Table.Distinct(${t}${p.cols?.length ? `, ${lits(p.cols)}` : ""})`),
  removeErrors: step("Rows", "Remove rows with errors", "Removed Errors", [COL],
    (t, p) => { const i = at(t, p.col); return where(t, (r) => !isErr(r[i])); },
    (t, p) => `Table.RemoveRowsWithErrors(${t}, {${lit(p.col)}})`),
  sort: step("Rows", "Sort", "Sorted Rows", [COL, ["dir", "select", "Order", { ascending: "ascending", descending: "descending" }]],
    (t, p) => {
      const i = at(t, p.col), d = p.dir === "descending" ? -1 : 1;
      return { ...t, rows: t.rows.toSorted(({ [i]: a }, { [i]: b }) => (a === b ? 0 : isNull(a) ? -d : isNull(b) || a > b ? d : -d)) };
    },
    (t, p) => `Table.Sort(${t}, {{${lit(p.col)}, Order.${p.dir === "descending" ? "Descending" : "Ascending"}}})`),

  replaceValues: step("Values", "Replace values", "Replaced Value", [COL, ["find", "text", "Value to find"], ["replace", "text", "Replace with (null for no value)"]],
    (t, p) => { const { find, to, inside } = replacing(t, p); return mapColumn(t, p.col, (v) => (inside && typeof v === "string" ? v.replaceAll(find, to) : (v ?? null) === find ? to : v)); },
    (t, p, before) => { const { find, to, inside, type } = replacing(before, p); return `Table.ReplaceValue(${t}, ${typedLit(find, type)}, ${typedLit(to, type)}, Replacer.${inside ? "ReplaceText" : "ReplaceValue"}, {${lit(p.col)}})`; }),
  replaceErrors: step("Values", "Replace errors", "Replaced Errors", [COL, ["replace", "text", "Replace with (null for no value)"]],
    (t, p) => { const i = at(t, p.col); return { ...t, rows: t.rows.map((r) => (isErr(r[i]) ? r.with(i, typed(p.replace || "null", t.types[p.col])) : r)) }; },
    (t, p, { types }) => `Table.ReplaceErrorValues(${t}, {{${lit(p.col)}, ${typedLit(typed(p.replace || "null", types[p.col]), types[p.col])}}})`),
  transformText: step("Values", "Format text", (p) => FORMATS[p.fn][2], [COL, ["fn", "select", "Format", Object.fromEntries(Object.entries(FORMATS).map(([k, f]) => [k, f[3]]))]],
    (t, p) => mapColumn(t, p.col, (v) => (typeof v === "string" ? FORMATS[p.fn][1](v) : v), "text"),
    (t, p) => `Table.TransformColumns(${t}, {{${lit(p.col)}, ${FORMATS[p.fn][0]}, type text}})`),
  fillDown: step("Values", "Fill down", "Filled Down", [COL],
    (t, p) => { let last = null; return mapColumn(t, p.col, (v) => (isNull(v) ? last : (last = v))); }, // an empty text is not a null
    (t, p) => `Table.FillDown(${t}, {${lit(p.col)}})`),

  append: step("Combine", "Append queries (more rows)", "Appended Query", [["query", "query", "Query to add below"]],
    (t, p, query) => {
      const o = query(p.query), columns = [...new Set([...t.columns, ...o.columns])];
      const types = Object.fromEntries(columns.map((c) => [c, !o.columns.includes(c) || o.types[c] === t.types[c] ? t.types[c] : t.columns.includes(c) ? undefined : o.types[c]]));
      return table(columns, types, [t, o].flatMap((x) => x.rows.map((r) => columns.map((c) => r[x.columns.indexOf(c)] ?? null))));
    },
    (t, p) => `Table.Combine({${t}, ${ref(p.query)}})`),
  merge: step("Combine", "Merge queries (more columns)", "Merged Queries",
    [["query", "query", "Other query"], ["leftKey", "col", "Matching column here"], ["rightKey", "otherCol", "Matching column there"], ["cols", "otherCols", "Columns to bring in"], ["kind", "select", "Join kind", Object.fromEntries(Object.keys(JOINS).map((k) => [k, k]))]],
    (t, p, query) => {
      const o = query(p.query), l = at(t, p.leftKey), r = at(o, p.rightKey), is = names(p.cols).map((c) => at(o, c));
      const matches = Map.groupBy(o.rows, (row) => JSON.stringify(row[r])); // the keys must be exactly equal, same type included
      const rows = t.rows.flatMap((row) => {
        const found = matches.get(JSON.stringify(row[l])) || [], none = [[...row, ...is.map(() => null)]];
        if (p.kind === "left anti") return found.length ? [] : none;
        return found.length ? found.map((m) => [...row, ...is.map((i) => m[i])]) : p.kind === "inner" ? [] : none;
      });
      const head = expandedNames(t, p);
      return table([...t.columns, ...head], { ...t.types, ...Object.fromEntries(head.map((h, k) => [h, o.types[o.columns[is[k]]]])) }, rows);
    },
    (t, p, before) => [
      `Table.NestedJoin(${t}, {${lit(p.leftKey)}}, ${ref(p.query)}, {${lit(p.rightKey)}}, ${lit(p.query)}, JoinKind.${JOINS[p.kind] || "LeftOuter"})`,
      names(p.cols).length
        ? [`Expanded ${p.query}`, (m) => `Table.ExpandTableColumn(${m}, ${lit(p.query)}, ${lits(names(p.cols))}, ${lits(expandedNames(before, p))})`]
        : ["Removed Columns", (m) => `Table.RemoveColumns(${m}, {${lit(p.query)}})`],
    ]),
};

const typesOf = (p) => Object.entries(p.types || { [p.col]: p.to });
const newName = (t, name) => { if (t.columns.includes(name)) throw new PqError(`Expression.Error: The field '${name}' already exists in the record.`); return name; };
const splitNames = (p, n) => Array.from({ length: Math.max(n, 1) }, (_, i) => names(p.names)[i] || `${p.col}.${i + 1}`);
const expandedNames = (t, p) => names(p.cols).map((c) => unique(c, t.columns, "."));
function replacing(t, p) {
  const type = t.types[p.col], find = typed(p.find, type), to = typed(p.replace ?? "", type);
  return { type, find, to, inside: type === "text" && Boolean(find) && !isNull(to) }; // text columns replace inside the cell, others the whole value
}

/** Runs the steps. Returns the table after each one (tables[0] is the source), their names, the M script, and the first error. */
export function runQuery({ name = "Query", source, steps }, queries = {}) {
  const query = (n) => { if (queries[n]) return queries[n]; throw new PqError(`Expression.Error: The import ${n} matches no exports.`); };
  const tables = [source], used = ["Source"], labels = [];
  const lines = [`Source = Excel.Workbook(File.Contents("C:\\VeloTunis\\${name}.xlsx")){[Item=${lit(name)}, Kind="Sheet"]}[Data]`];
  let error = null;
  const write = (title, code) => { const n = unique(title, used, ""); used.push(n); lines.push(`${ref(n)} = ${code}`); return n; };
  for (const { type, params: p = {} } of steps) {
    const s = STEPS[type], before = tables.at(-1);
    try {
      if (!s) throw new PqError(`Unknown step "${type}".`);
      if (!error) tables.push(s.run(before, p, query));
    } catch (e) {
      if (!(e instanceof PqError)) throw e;
      error = e.message;
    }
    if (!s) { labels.push(type); continue; }
    const title = typeof s.name === "function" ? s.name(p) : s.name;
    try {
      const code = [s.m(ref(used.at(-1)), p, before, tables.at(-1))].flat(1);
      const first = write(title, code[0]);
      labels.push(code[1] ? `${first}, ${write(code[1][0], code[1][1](ref(first)))}` : first);
    } catch { labels.push(title); } // half-filled step: nothing to write yet
  }
  return { tables, names: labels, error, errorStep: error ? tables.length - 1 : -1, m: `let\n${lines.map((l) => `    ${l}`).join(",\n")}\nin\n    ${ref(used.at(-1))}` };
}

/** What still differs from the target, in words. The order of rows and columns does not matter. */
export function differences(got, want, checkTypes) {
  const missing = want.columns.filter((c) => !got.columns.includes(c)), extra = got.columns.filter((c) => !want.columns.includes(c));
  const out = [];
  if (missing.length) out.push(`Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`);
  if (extra.length) out.push(`Not in the target: ${extra.join(", ")}.`);
  if (checkTypes) for (const [c, type] of Object.entries(want.types)) {
    if (got.columns.includes(c) && got.types[c] !== type) out.push(`${c} should have the type ${TYPES[type]}, and it is ${got.types[c] ? TYPES[got.types[c]] : "not set (Any)"}.`);
  }
  if (got.rows.length !== want.rows.length) out.push(`Expected ${want.rows.length} rows, got ${got.rows.length}.`);
  if (missing.length) return out;
  const line = (t) => (r) => want.columns.map((c) => { const v = r[t.columns.indexOf(c)]; return typeof v === "number" ? Math.round(v * 100) / 100 : v ?? null; });
  const a = got.rows.map(line(got)), b = want.rows.map(line(want)), id = JSON.stringify;
  const only = (x, y) => { const left = y.map(id); return x.find((r) => { const k = left.indexOf(id(r)); if (k < 0) return true; left.splice(k, 1); return false; }); };
  const lacking = only(b, a), odd = only(a, b);
  if (lacking) out.push(`No row reads ${lacking.map(show).join(", ")}.`);
  if (odd) out.push(`This row should be different: ${odd.map(show).join(", ")}.`);
  return out;
}
