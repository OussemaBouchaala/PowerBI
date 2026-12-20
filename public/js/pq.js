// A small Power Query engine: a query is a source table plus a list of applied steps. Each step type knows
// how to transform the table and which M code Power Query would write for it, so learners click through the
// same steps as in the Power Query Editor and read the M that results.

export class PqError extends Error {}

export const TYPES = ["text", "number", "whole", "date", "any"];
const M_TYPE = { text: "type text", number: "type number", whole: "Int64.Type", date: "type date", any: "type any" };

const isErr = (v) => v && typeof v === "object" && "error" in v;
const isNull = (v) => v === null || v === undefined;

export function cloneTable(t) {
  return { columns: t.columns.slice(), types: { ...(t.types || {}) }, rows: t.rows.map((r) => r.slice()) };
}

// Source data is given as an array of arrays; the first row holds generic names Column1..n until headers are promoted.
export function sourceTable(raw, { headers = false } = {}) {
  const width = Math.max(...raw.map((r) => r.length));
  const rows = raw.map((r) => Array.from({ length: width }, (_, i) => (r[i] === undefined || r[i] === "" ? (r[i] === "" ? "" : null) : r[i])));
  if (headers) {
    const [h, ...rest] = rows;
    return { columns: h.map(String), types: {}, rows: rest };
  }
  return { columns: Array.from({ length: width }, (_, i) => `Column${i + 1}`), types: {}, rows };
}

function colIndex(t, name) {
  const i = t.columns.indexOf(name);
  if (i < 0) throw new PqError(`Expression.Error: The column '${name}' of the table wasn't found.`);
  return i;
}

function convert(v, type) {
  if (isNull(v) || isErr(v)) return v;
  if (type === "text") return String(v);
  if (type === "number" || type === "whole") {
    if (typeof v === "number") return type === "whole" ? Math.round(v) : v;
    const s = String(v).trim().replace(/\s/g, "").replace(/,(\d{1,2})$/, ".$1");
    if (s === "") return null;
    const n = Number(s);
    if (isNaN(n)) return { error: `DataFormat.Error: We couldn't convert to Number. Details: ${String(v)}` };
    return type === "whole" ? Math.round(n) : n;
  }
  if (type === "date") {
    const s = String(v).trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) return iso(+m[1], +m[2], +m[3]) || { error: `DataFormat.Error: We couldn't parse the input provided as a Date value. Details: ${s}` };
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return iso(+m[3], +m[2], +m[1]) || { error: `DataFormat.Error: We couldn't parse the input provided as a Date value. Details: ${s}` };
    return { error: `DataFormat.Error: We couldn't parse the input provided as a Date value. Details: ${s}` };
  }
  return v;
}
function iso(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

const TEXT_FNS = {
  trim: { m: "Text.Trim", f: (s) => s.trim() },
  clean: { m: "Text.Clean", f: (s) => s.replace(/[\u0000-\u001f\u007f]/g, "") },
  upper: { m: "Text.Upper", f: (s) => s.toUpperCase() },
  lower: { m: "Text.Lower", f: (s) => s.toLowerCase() },
  proper: { m: "Text.Proper", f: (s) => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (a, b, c) => b + c.toUpperCase()) },
};

const mstr = (s) => `"${String(s).replace(/"/g, '""')}"`;
const mlist = (xs) => `{${xs.map(mstr).join(", ")}}`;
const mval = (v) => (typeof v === "number" ? String(v) : isNull(v) ? "null" : mstr(v));

// Each step type: label, fields (for the UI form), apply(table, params, ctx) and m(prev, params).
export const STEP_TYPES = {
  promoteHeaders: {
    label: "Use first row as headers",
    fields: [],
    apply(t) {
      if (!t.rows.length) throw new PqError("There is no first row to promote.");
      const [h, ...rest] = t.rows;
      const seen = {};
      const columns = h.map((v, i) => {
        let name = isNull(v) || v === "" ? `Column${i + 1}` : String(v);
        if (seen[name]) name = `${name}_${seen[name]++}`;
        else seen[name] = 1;
        return name;
      });
      return { columns, types: {}, rows: rest };
    },
    m: (prev) => `Table.PromoteHeaders(${prev}, [PromoteAllScalars=true])`,
    name: "Promoted Headers",
  },
  changeType: {
    label: "Change type",
    fields: [{ key: "col", type: "col", label: "Column" }, { key: "to", type: "select", label: "New type", options: TYPES }],
    apply(t, p) {
      const i = colIndex(t, p.col);
      const out = cloneTable(t);
      out.rows.forEach((r) => { r[i] = convert(r[i], p.to); });
      out.types[p.col] = p.to;
      return out;
    },
    m: (prev, p) => `Table.TransformColumnTypes(${prev}, {{${mstr(p.col)}, ${M_TYPE[p.to]}}})`,
    name: "Changed Type",
  },
  removeColumns: {
    label: "Remove columns",
    fields: [{ key: "cols", type: "cols", label: "Columns to remove" }],
    apply(t, p) {
      const idx = p.cols.map((c) => colIndex(t, c));
      const keep = t.columns.map((_, i) => i).filter((i) => !idx.includes(i));
      return pick(t, keep);
    },
    m: (prev, p) => `Table.RemoveColumns(${prev}, ${mlist(p.cols)})`,
    name: "Removed Columns",
  },
  selectColumns: {
    label: "Keep only these columns (remove other columns)",
    fields: [{ key: "cols", type: "cols", label: "Columns to keep" }],
    apply(t, p) { return pick(t, p.cols.map((c) => colIndex(t, c))); },
    m: (prev, p) => `Table.SelectColumns(${prev}, ${mlist(p.cols)})`,
    name: "Removed Other Columns",
  },
  renameColumn: {
    label: "Rename column",
    fields: [{ key: "col", type: "col", label: "Column" }, { key: "to", type: "text", label: "New name" }],
    apply(t, p) {
      const i = colIndex(t, p.col);
      if (!p.to) throw new PqError("Type a new column name.");
      if (t.columns.includes(p.to) && p.to !== p.col) throw new PqError(`Expression.Error: The field '${p.to}' already exists in the record.`);
      const out = cloneTable(t);
      out.columns[i] = p.to;
      if (out.types[p.col]) { out.types[p.to] = out.types[p.col]; delete out.types[p.col]; }
      return out;
    },
    m: (prev, p) => `Table.RenameColumns(${prev}, {{${mstr(p.col)}, ${mstr(p.to)}}})`,
    name: "Renamed Columns",
  },
  filterRows: {
    label: "Filter rows",
    fields: [
      { key: "col", type: "col", label: "Column" },
      { key: "op", type: "select", label: "Keep rows where", options: ["equals", "does not equal", "is greater than", "is less than", "is greater than or equal to", "contains", "is not null", "is not blank"] },
      { key: "value", type: "text", label: "Value", optional: true },
    ],
    apply(t, p) {
      const i = colIndex(t, p.col);
      const typed = t.types[p.col];
      const val = typed === "number" || typed === "whole" ? Number(p.value) : p.value;
      const test = filterTest(p.op, val);
      const out = cloneTable(t);
      out.rows = out.rows.filter((r) => !isErr(r[i]) && test(r[i]));
      return out;
    },
    m(prev, p, t) {
      const typed = t && (t.types[p.col] === "number" || t.types[p.col] === "whole");
      const v = typed ? String(Number(p.value)) : mstr(p.value ?? "");
      const c = `[${p.col.includes(" ") ? `#${mstr(p.col)}` : p.col}]`;
      const cond = {
        "equals": `${c} = ${v}`, "does not equal": `${c} <> ${v}`, "is greater than": `${c} > ${v}`,
        "is less than": `${c} < ${v}`, "is greater than or equal to": `${c} >= ${v}`, "contains": `Text.Contains(${c}, ${v})`,
        "is not null": `${c} <> null`, "is not blank": `${c} <> null and ${c} <> ""`,
      }[p.op];
      return `Table.SelectRows(${prev}, each ${cond})`;
    },
    name: "Filtered Rows",
  },
  replaceValues: {
    label: "Replace values",
    fields: [{ key: "col", type: "col", label: "Column" }, { key: "find", type: "text", label: "Value to find" }, { key: "replace", type: "text", label: "Replace with", optional: true }],
    apply(t, p) {
      const i = colIndex(t, p.col);
      const out = cloneTable(t);
      const typed = out.types[p.col];
      out.rows.forEach((r) => {
        if (isErr(r[i])) return;
        if (typed === "number" || typed === "whole") {
          if (r[i] === Number(p.find) || (p.find === "null" && isNull(r[i]))) r[i] = p.replace === "null" || p.replace === "" ? null : Number(p.replace);
        } else if (p.find === "null") {
          if (isNull(r[i])) r[i] = p.replace ?? "";
        } else if (typeof r[i] === "string") {
          r[i] = r[i].split(p.find).join(p.replace ?? "");
        }
      });
      return out;
    },
    m(prev, p, t) {
      const typed = t && (t.types[p.col] === "number" || t.types[p.col] === "whole");
      if (typed || p.find === "null") {
        const rep = p.replace === "null" || p.replace === "" || p.replace === undefined ? "null" : typed ? String(Number(p.replace)) : mstr(p.replace);
        return `Table.ReplaceValue(${prev}, ${p.find === "null" ? "null" : Number(p.find)}, ${rep}, Replacer.ReplaceValue, {${mstr(p.col)}})`;
      }
      return `Table.ReplaceValue(${prev}, ${mstr(p.find)}, ${mstr(p.replace ?? "")}, Replacer.ReplaceText, {${mstr(p.col)}})`;
    },
    name: "Replaced Value",
  },
  transformText: {
    label: "Format text (trim, clean, case)",
    fields: [{ key: "col", type: "col", label: "Column" }, { key: "fn", type: "select", label: "Format", options: Object.keys(TEXT_FNS) }],
    apply(t, p) {
      const i = colIndex(t, p.col);
      const out = cloneTable(t);
      out.rows.forEach((r) => { if (typeof r[i] === "string") r[i] = TEXT_FNS[p.fn].f(r[i]); });
      return out;
    },
    m: (prev, p) => `Table.TransformColumns(${prev}, {{${mstr(p.col)}, ${TEXT_FNS[p.fn].m}, type text}})`,
    name: "Formatted Text",
  },
  splitColumn: {
    label: "Split column by delimiter",
    fields: [{ key: "col", type: "col", label: "Column" }, { key: "delimiter", type: "text", label: "Delimiter" }, { key: "names", type: "text", label: "New column names (comma separated)" }],
    apply(t, p) {
      const i = colIndex(t, p.col);
      const names = String(p.names || "").split(",").map((s) => s.trim()).filter(Boolean);
      if (names.length < 2) throw new PqError("Give at least two names for the new columns, e.g. City, Country.");
      if (!p.delimiter) throw new PqError("Type the delimiter, e.g. - or a comma.");
      const columns = t.columns.slice(0, i).concat(names, t.columns.slice(i + 1));
      const rows = t.rows.map((r) => {
        const parts = isNull(r[i]) ? [] : String(r[i]).split(p.delimiter);
        const head = parts.slice(0, names.length - 1);
        const tail = parts.slice(names.length - 1);
        const vals = head.concat(tail.length ? [tail.join(p.delimiter)] : []);
        return r.slice(0, i).concat(names.map((_, k) => (vals[k] === undefined ? null : vals[k])), r.slice(i + 1));
      });
      const types = { ...t.types };
      delete types[p.col];
      return { columns, types, rows };
    },
    m(prev, p) {
      const names = String(p.names || "").split(",").map((s) => s.trim()).filter(Boolean);
      return `Table.SplitColumn(${prev}, ${mstr(p.col)}, Splitter.SplitTextByDelimiter(${mstr(p.delimiter)}, QuoteStyle.Csv), ${mlist(names)})`;
    },
    name: "Split Column by Delimiter",
  },
  removeDuplicates: {
    label: "Remove duplicates",
    fields: [{ key: "cols", type: "cols", label: "Based on columns (none = whole row)", optional: true }],
    apply(t, p) {
      const idx = p.cols && p.cols.length ? p.cols.map((c) => colIndex(t, c)) : t.columns.map((_, i) => i);
      const seen = new Set();
      const out = cloneTable(t);
      out.rows = out.rows.filter((r) => {
        const k = JSON.stringify(idx.map((i) => r[i])); // case-sensitive, like Table.Distinct
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      return out;
    },
    m: (prev, p) => (p.cols && p.cols.length ? `Table.Distinct(${prev}, ${mlist(p.cols)})` : `Table.Distinct(${prev})`),
    name: "Removed Duplicates",
  },
  removeBlankRows: {
    label: "Remove blank rows",
    fields: [],
    apply(t) {
      const out = cloneTable(t);
      out.rows = out.rows.filter((r) => r.some((v) => !isNull(v) && v !== ""));
      return out;
    },
    m: (prev) => `Table.SelectRows(${prev}, each not List.IsEmpty(List.RemoveMatchingItems(Record.FieldValues(_), {"", null})))`,
    name: "Removed Blank Rows",
  },
  removeTopRows: {
    label: "Remove top rows",
    fields: [{ key: "n", type: "number", label: "Number of rows" }],
    apply(t, p) {
      const out = cloneTable(t);
      out.rows = out.rows.slice(Number(p.n) || 0);
      return out;
    },
    m: (prev, p) => `Table.Skip(${prev}, ${Number(p.n) || 0})`,
    name: "Removed Top Rows",
  },
  removeErrors: {
    label: "Remove errors",
    fields: [{ key: "col", type: "col", label: "Column" }],
    apply(t, p) {
      const i = colIndex(t, p.col);
      const out = cloneTable(t);
      out.rows = out.rows.filter((r) => !isErr(r[i]));
      return out;
    },
    m: (prev, p) => `Table.RemoveRowsWithErrors(${prev}, {${mstr(p.col)}})`,
    name: "Removed Errors",
  },
  fillDown: {
    label: "Fill down",
    fields: [{ key: "col", type: "col", label: "Column" }],
    apply(t, p) {
      const i = colIndex(t, p.col);
      const out = cloneTable(t);
      let last = null;
      out.rows.forEach((r) => { if (isNull(r[i]) || r[i] === "") r[i] = last; else last = r[i]; });
      return out;
    },
    m: (prev, p) => `Table.FillDown(${prev}, {${mstr(p.col)}})`,
    name: "Filled Down",
  },
  unpivot: {
    label: "Unpivot other columns",
    fields: [{ key: "keep", type: "cols", label: "Columns to keep (all others are unpivoted)" }, { key: "attr", type: "text", label: "Attribute column name" }, { key: "value", type: "text", label: "Value column name" }],
    apply(t, p) {
      const keep = (p.keep || []).map((c) => colIndex(t, c));
      const others = t.columns.map((_, i) => i).filter((i) => !keep.includes(i));
      const attr = p.attr || "Attribute", val = p.value || "Value";
      const rows = [];
      for (const r of t.rows) {
        for (const i of others) {
          if (isNull(r[i])) continue; // Power Query drops nulls when unpivoting
          rows.push(keep.map((k) => r[k]).concat([t.columns[i], r[i]]));
        }
      }
      const types = {};
      keep.forEach((k) => { if (t.types[t.columns[k]]) types[t.columns[k]] = t.types[t.columns[k]]; });
      types[attr] = "text";
      return { columns: keep.map((k) => t.columns[k]).concat([attr, val]), types, rows };
    },
    m: (prev, p) => `Table.UnpivotOtherColumns(${prev}, ${mlist(p.keep || [])}, ${mstr(p.attr || "Attribute")}, ${mstr(p.value || "Value")})`,
    name: "Unpivoted Other Columns",
  },
  groupBy: {
    label: "Group by",
    fields: [
      { key: "keys", type: "cols", label: "Group by columns" },
      { key: "op", type: "select", label: "Operation", options: ["sum", "count rows", "average", "min", "max", "count distinct"] },
      { key: "col", type: "col", label: "Column to aggregate", optional: true },
      { key: "name", type: "text", label: "New column name" },
    ],
    apply(t, p) {
      const keys = (p.keys || []).map((c) => colIndex(t, c));
      if (!keys.length) throw new PqError("Choose at least one column to group by.");
      if (!p.name) throw new PqError("Name the new column, e.g. Total Sales.");
      const ci = p.op === "count rows" ? -1 : colIndex(t, p.col);
      if (ci >= 0 && p.op !== "count distinct" && !["number", "whole"].includes(t.types[p.col])) {
        throw new PqError(`Expression.Error: We cannot apply operator + to types Text and Text. Change the type of '${p.col}' to a number first.`);
      }
      const groups = new Map();
      for (const r of t.rows) {
        const k = JSON.stringify(keys.map((i) => r[i]));
        if (!groups.has(k)) groups.set(k, { key: keys.map((i) => r[i]), vals: [] });
        groups.get(k).vals.push(ci >= 0 ? r[ci] : 1);
      }
      const rows = [...groups.values()].map((g) => {
        const nums = g.vals.filter((v) => typeof v === "number");
        let v;
        switch (p.op) {
          case "count rows": v = g.vals.length; break;
          case "sum": v = nums.reduce((s, x) => s + x, 0); break;
          case "average": v = nums.length ? nums.reduce((s, x) => s + x, 0) / nums.length : null; break;
          case "min": v = nums.length ? Math.min(...nums) : null; break;
          case "max": v = nums.length ? Math.max(...nums) : null; break;
          case "count distinct": v = new Set(g.vals).size; break;
        }
        return g.key.concat([v]);
      });
      const types = {};
      keys.forEach((k) => { if (t.types[t.columns[k]]) types[t.columns[k]] = t.types[t.columns[k]]; });
      types[p.name] = p.op === "count rows" || p.op === "count distinct" ? "whole" : "number";
      return { columns: keys.map((k) => t.columns[k]).concat([p.name]), types, rows };
    },
    m(prev, p) {
      const agg = {
        "count rows": "each Table.RowCount(_), Int64.Type",
        "sum": `each List.Sum([${p.col}]), type number`,
        "average": `each List.Average([${p.col}]), type number`,
        "min": `each List.Min([${p.col}]), type number`,
        "max": `each List.Max([${p.col}]), type number`,
        "count distinct": `each List.Count(List.Distinct([${p.col}])), Int64.Type`,
      }[p.op];
      return `Table.Group(${prev}, ${mlist(p.keys || [])}, {{${mstr(p.name)}, ${agg}}})`;
    },
    name: "Grouped Rows",
  },
  addColumn: {
    label: "Add custom column",
    fields: [{ key: "name", type: "text", label: "New column name" }, { key: "expr", type: "text", label: "Formula, e.g. [Quantity] * [Price]" }],
    apply(t, p) {
      if (!p.name) throw new PqError("Name the new column.");
      const ast = parseM(p.expr || "");
      const out = cloneTable(t);
      out.columns.push(p.name);
      out.rows.forEach((r) => {
        const rec = Object.fromEntries(t.columns.map((c, i) => [c, r[i]]));
        let v;
        try { v = evalM(ast, rec); } catch (e) { v = { error: e.message }; }
        r.push(v);
      });
      return out;
    },
    m: (prev, p) => `Table.AddColumn(${prev}, ${mstr(p.name)}, each ${p.expr})`,
    name: "Added Custom",
  },
  sort: {
    label: "Sort",
    fields: [{ key: "col", type: "col", label: "Column" }, { key: "dir", type: "select", label: "Order", options: ["ascending", "descending"] }],
    apply(t, p) {
      const i = colIndex(t, p.col);
      const out = cloneTable(t);
      const d = p.dir === "descending" ? -1 : 1;
      out.rows.sort((a, b) => (a[i] < b[i] ? -d : a[i] > b[i] ? d : 0));
      return out;
    },
    m: (prev, p) => `Table.Sort(${prev}, {{${mstr(p.col)}, Order.${p.dir === "descending" ? "Descending" : "Ascending"}}})`,
    name: "Sorted Rows",
  },
  merge: {
    label: "Merge queries (lookup columns from another query)",
    fields: [
      { key: "query", type: "query", label: "Other query" },
      { key: "leftKey", type: "col", label: "Matching column in this query" },
      { key: "rightKey", type: "text", label: "Matching column in the other query" },
      { key: "cols", type: "text", label: "Columns to bring in (comma separated)" },
      { key: "kind", type: "select", label: "Join kind", options: ["left outer", "inner", "left anti"] },
    ],
    apply(t, p, ctx) {
      const other = ctx.query(p.query);
      const li = colIndex(t, p.leftKey);
      const ri = colIndex(other, p.rightKey);
      const cols = String(p.cols || "").split(",").map((s) => s.trim()).filter(Boolean);
      const ci = cols.map((c) => colIndex(other, c));
      const index = new Map();
      other.rows.forEach((r) => {
        const k = norm(r[ri]);
        if (!index.has(k)) index.set(k, []);
        index.get(k).push(r);
      });
      const rows = [];
      for (const r of t.rows) {
        const matches = index.get(norm(r[li])) || [];
        if (p.kind === "left anti") { if (!matches.length) rows.push(r.slice().concat(cols.map(() => null))); continue; }
        if (!matches.length) { if (p.kind !== "inner") rows.push(r.slice().concat(cols.map(() => null))); continue; }
        for (const m of matches) rows.push(r.slice().concat(ci.map((i) => m[i])));
      }
      const types = { ...t.types };
      cols.forEach((c) => { if (other.types[c]) types[c] = other.types[c]; });
      return { columns: t.columns.concat(cols), types, rows };
    },
    m(prev, p) {
      const cols = String(p.cols || "").split(",").map((s) => s.trim()).filter(Boolean);
      const kind = { "left outer": "JoinKind.LeftOuter", "inner": "JoinKind.Inner", "left anti": "JoinKind.LeftAnti" }[p.kind] || "JoinKind.LeftOuter";
      return [
        `Table.NestedJoin(${prev}, {${mstr(p.leftKey)}}, ${mref(p.query)}, {${mstr(p.rightKey)}}, ${mstr(p.query)}, ${kind})`,
        (merged) => `Table.ExpandTableColumn(${merged}, ${mstr(p.query)}, ${mlist(cols)}, ${mlist(cols)})`,
      ];
    },
    name: "Merged Queries",
    name2: "Expanded",
  },
  append: {
    label: "Append queries",
    fields: [{ key: "query", type: "query", label: "Query to append" }],
    apply(t, p, ctx) {
      const other = ctx.query(p.query);
      const columns = t.columns.concat(other.columns.filter((c) => !t.columns.includes(c)));
      const rowsOf = (tb) => tb.rows.map((r) => columns.map((c) => { const i = tb.columns.indexOf(c); return i < 0 ? null : r[i]; }));
      return { columns, types: { ...other.types, ...t.types }, rows: rowsOf(t).concat(rowsOf(other)) };
    },
    m: (prev, p) => `Table.Combine({${prev}, ${mref(p.query)}})`,
    name: "Appended Query",
  },
};

const norm = (v) => (typeof v === "string" ? v.trim().toLowerCase() : v);
const mref = (name) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : `#${mstr(name)}`);

function pick(t, idx) {
  const types = {};
  idx.forEach((i) => { if (t.types[t.columns[i]]) types[t.columns[i]] = t.types[t.columns[i]]; });
  return { columns: idx.map((i) => t.columns[i]), types, rows: t.rows.map((r) => idx.map((i) => r[i])) };
}

function filterTest(op, val) {
  const eq = (a, b) => (typeof a === "string" && typeof b === "string" ? a === b : a == b); // eslint-disable-line eqeqeq
  switch (op) {
    case "equals": return (v) => eq(v, val);
    case "does not equal": return (v) => !eq(v, val);
    case "is greater than": return (v) => !isNull(v) && v > val;
    case "is less than": return (v) => !isNull(v) && v < val;
    case "is greater than or equal to": return (v) => !isNull(v) && v >= val;
    case "contains": return (v) => typeof v === "string" && v.includes(val);
    case "is not null": return (v) => !isNull(v);
    case "is not blank": return (v) => !isNull(v) && v !== "";
  }
  throw new PqError(`Unknown filter "${op}".`);
}

// Run a query's steps. Returns { tables: [after each step], error, errorStep }.
export function runQuery(query, ctx = { query: () => { throw new PqError("No other queries here."); } }) {
  let t = cloneTable(query.source);
  const tables = [t];
  for (let k = 0; k < query.steps.length; k++) {
    const s = query.steps[k];
    const type = STEP_TYPES[s.type];
    try {
      if (!type) throw new PqError(`Unknown step "${s.type}".`);
      t = type.apply(t, s.params || {}, ctx);
      tables.push(t);
    } catch (e) {
      return { tables, error: e.message, errorStep: k };
    }
  }
  return { tables, error: null, errorStep: -1 };
}

// The M script Power Query would show in the Advanced Editor.
export function toM(query, sourceExpr = "Source") {
  const src = query.sourceM || (query.name
    ? `Excel.Workbook(File.Contents("C:\\VeloTunis\\${query.name}.xlsx")){[Item="${query.name}",Kind="Sheet"]}[Data]`
    : sourceExpr);
  const lines = [`    Source = ${src}`];
  let prev = "Source";
  const used = new Set(["Source"]);
  const uniq = (base) => {
    let n = base, k = 1;
    while (used.has(n)) n = `${base}${k++}`;
    used.add(n);
    return n;
  };
  const ref = (n) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(n) ? n : `#"${n}"`);
  let t = query.source;
  query.steps.forEach((s) => {
    const type = STEP_TYPES[s.type];
    if (!type) return;
    const code = type.m(ref(prev), s.params || {}, t);
    if (Array.isArray(code)) {
      const n1 = uniq(type.name);
      lines.push(`    ${ref(n1)} = ${code[0]}`);
      const n2 = uniq(type.name2 || type.name);
      lines.push(`    ${ref(n2)} = ${code[1](ref(n1))}`);
      prev = n2;
    } else {
      const n = uniq(type.name);
      lines.push(`    ${ref(n)} = ${code}`);
      prev = n;
    }
    try { t = type.apply(t, s.params || {}, { query: () => ({ columns: [], types: {}, rows: [] }) }); } catch { /* keep last good table for types */ }
  });
  return `let\n${lines.join(",\n")}\nin\n    ${ref(prev)}`;
}

// Compare a result table with the target. Returns { ok, problems: [string] }.
export function compareTables(got, want) {
  const problems = [];
  const missing = want.columns.filter((c) => !got.columns.includes(c));
  const extra = got.columns.filter((c) => !want.columns.includes(c));
  if (missing.length) problems.push(`Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`);
  if (extra.length) problems.push(`Column${extra.length > 1 ? "s" : ""} that should not be there: ${extra.join(", ")}.`);
  if (!missing.length && !extra.length && got.columns.join("|") !== want.columns.join("|")) {
    problems.push(`The columns are in a different order. Expected: ${want.columns.join(", ")}.`);
  }
  if (want.types) {
    for (const [c, ty] of Object.entries(want.types)) {
      if (got.columns.includes(c) && (got.types[c] || "any") !== ty) problems.push(`Column ${c} should have type ${ty} (it is ${got.types[c] || "any / not set"}).`);
    }
  }
  if (got.rows.length !== want.rows.length) problems.push(`Expected ${want.rows.length} rows, got ${got.rows.length}.`);
  if (problems.length) return { ok: false, problems };
  for (let r = 0; r < want.rows.length; r++) {
    for (let c = 0; c < want.columns.length; c++) {
      const gi = got.columns.indexOf(want.columns[c]);
      const a = got.rows[r][gi], b = want.rows[r][c];
      const same = typeof b === "number" ? typeof a === "number" && Math.abs(a - b) < 0.005 : a === b || (isNull(a) && isNull(b));
      if (!same) {
        problems.push(`Row ${r + 1}, column ${want.columns[c]}: expected ${show(b)}, got ${show(a)}.`);
        if (problems.length >= 3) return { ok: false, problems };
      }
    }
  }
  return { ok: !problems.length, problems };
}

export function show(v) {
  if (isNull(v)) return "null";
  if (isErr(v)) return "Error";
  if (typeof v === "string") return `"${v}"`;
  return String(v);
}
export { isErr, isNull };

// ------------------------------------------------------------------ tiny M expression language for custom columns

export function parseM(src) {
  const toks = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '"') {
      let s = ""; i++;
      while (i < src.length && !(src[i] === '"' && src[i + 1] !== '"')) { if (src[i] === '"') i++; s += src[i++]; }
      if (src[i] !== '"') throw new PqError("Expression.SyntaxError: Text is missing its closing quote.");
      i++; toks.push({ k: "str", v: s }); continue;
    }
    if (c === "[") {
      const end = src.indexOf("]", i);
      if (end < 0) throw new PqError("Expression.SyntaxError: Token ']' expected.");
      toks.push({ k: "field", v: src.slice(i + 1, end) }); i = end + 1; continue;
    }
    if (/[0-9]/.test(c)) { const m = src.slice(i).match(/^[0-9]+(\.[0-9]+)?/)[0]; toks.push({ k: "num", v: Number(m) }); i += m.length; continue; }
    if (/[A-Za-z_#]/.test(c)) { const m = src.slice(i).match(/^[A-Za-z_#][A-Za-z0-9_.]*/)[0]; toks.push({ k: "id", v: m }); i += m.length; continue; }
    const op = ["<>", "<=", ">=", "=", "<", ">", "+", "-", "*", "/", "&", "(", ")", ","].find((o) => src.startsWith(o, i));
    if (!op) throw new PqError(`Expression.SyntaxError: Unexpected "${c}".`);
    toks.push({ k: "op", v: op }); i += op.length;
  }
  toks.push({ k: "eof" });
  let p = 0;
  const peek = () => toks[p];
  const isId = (v) => peek().k === "id" && peek().v === v;
  const isOp = (v) => peek().k === "op" && peek().v === v;
  const expr = () => {
    if (isId("if")) {
      p++;
      const c = expr();
      if (!isId("then")) throw new PqError("Expression.SyntaxError: Token 'then' expected.");
      p++;
      const a = expr();
      if (!isId("else")) throw new PqError("Expression.SyntaxError: Token 'else' expected (M always needs an else).");
      p++;
      return { t: "if", c, a, b: expr() };
    }
    return or();
  };
  const or = () => { let l = and(); while (isId("or")) { p++; l = { t: "bin", op: "or", l, r: and() }; } return l; };
  const and = () => { let l = not(); while (isId("and")) { p++; l = { t: "bin", op: "and", l, r: not() }; } return l; };
  const not = () => (isId("not") ? (p++, { t: "not", e: not() }) : cmp());
  const cmp = () => {
    let l = cat();
    while (peek().k === "op" && ["=", "<>", "<", ">", "<=", ">="].includes(peek().v)) { const op = toks[p++].v; l = { t: "bin", op, l, r: cat() }; }
    return l;
  };
  const cat = () => { let l = add(); while (isOp("&")) { p++; l = { t: "bin", op: "&", l, r: add() }; } return l; };
  const add = () => { let l = mul(); while (isOp("+") || isOp("-")) { const op = toks[p++].v; l = { t: "bin", op, l, r: mul() }; } return l; };
  const mul = () => { let l = un(); while (isOp("*") || isOp("/")) { const op = toks[p++].v; l = { t: "bin", op, l, r: un() }; } return l; };
  const un = () => (isOp("-") ? (p++, { t: "neg", e: un() }) : prim());
  const prim = () => {
    const t = toks[p++];
    if (t.k === "num") return { t: "lit", v: t.v };
    if (t.k === "str") return { t: "lit", v: t.v };
    if (t.k === "field") return { t: "field", v: t.v };
    if (t.k === "op" && t.v === "(") { const e = expr(); if (!isOp(")")) throw new PqError("Expression.SyntaxError: Token ')' expected."); p++; return e; }
    if (t.k === "id") {
      if (t.v === "null") return { t: "lit", v: null };
      if (t.v === "true" || t.v === "false") return { t: "lit", v: t.v === "true" };
      if (isOp("(")) {
        p++;
        const args = [];
        if (!isOp(")")) { args.push(expr()); while (isOp(",")) { p++; args.push(expr()); } }
        if (!isOp(")")) throw new PqError("Expression.SyntaxError: Token ')' expected.");
        p++;
        return { t: "call", fn: t.v, args };
      }
      throw new PqError(`Expression.Error: The name '${t.v}' wasn't recognized. Make sure it's spelled correctly.`);
    }
    throw new PqError("Expression.SyntaxError: Token Literal expected.");
  };
  const ast = expr();
  if (peek().k !== "eof") throw new PqError("Expression.SyntaxError: Token Eof expected.");
  return ast;
}

const M_FNS = {
  "Text.Upper": (s) => (isNull(s) ? null : String(s).toUpperCase()),
  "Text.Lower": (s) => (isNull(s) ? null : String(s).toLowerCase()),
  "Text.Trim": (s) => (isNull(s) ? null : String(s).trim()),
  "Text.Proper": (s) => (isNull(s) ? null : TEXT_FNS.proper.f(String(s))),
  "Text.Start": (s, n) => (isNull(s) ? null : String(s).slice(0, n)),
  "Text.End": (s, n) => (isNull(s) ? null : String(s).slice(-n)),
  "Text.Length": (s) => (isNull(s) ? null : String(s).length),
  "Text.Contains": (s, x) => (isNull(s) ? null : String(s).includes(x)),
  "Text.From": (v) => (isNull(v) ? null : String(v)),
  "Number.From": (v) => { if (isNull(v)) return null; const n = Number(v); if (isNaN(n)) throw new PqError(`DataFormat.Error: We couldn't convert to Number. Details: ${v}`); return n; },
  "Number.Round": (v, d = 0) => (isNull(v) ? null : Math.round(v * 10 ** d) / 10 ** d),
  "Date.Year": (d) => (isNull(d) ? null : Number(String(d).slice(0, 4))),
  "Date.Month": (d) => (isNull(d) ? null : Number(String(d).slice(5, 7))),
};

export function evalM(node, rec) {
  switch (node.t) {
    case "lit": return node.v;
    case "field":
      if (!(node.v in rec)) throw new PqError(`Expression.Error: The field '${node.v}' of the record wasn't found.`);
      if (isErr(rec[node.v])) throw new PqError(rec[node.v].error);
      return rec[node.v];
    case "neg": { const v = evalM(node.e, rec); return isNull(v) ? null : -v; }
    case "not": return !evalM(node.e, rec);
    case "if": return evalM(node.c, rec) === true ? evalM(node.a, rec) : evalM(node.b, rec);
    case "call": {
      const f = M_FNS[node.fn];
      if (!f) throw new PqError(`Expression.Error: The name '${node.fn}' wasn't recognized (this sandbox knows ${Object.keys(M_FNS).join(", ")}).`);
      return f(...node.args.map((a) => evalM(a, rec)));
    }
    case "bin": {
      const a = evalM(node.l, rec);
      if (node.op === "and") return a === true && evalM(node.r, rec) === true;
      if (node.op === "or") return a === true || evalM(node.r, rec) === true;
      const b = evalM(node.r, rec);
      if (node.op === "&") {
        if (typeof a === "number" || typeof b === "number") throw new PqError("Expression.Error: We cannot apply operator & to types Text and Number. Use Text.From() on the number.");
        return isNull(a) || isNull(b) ? null : a + b;
      }
      if (["+", "-", "*", "/"].includes(node.op)) {
        if (isNull(a) || isNull(b)) return null; // in M, null propagates through arithmetic
        if (typeof a !== "number" || typeof b !== "number") throw new PqError(`Expression.Error: We cannot apply operator ${node.op} to types ${typeof a === "number" ? "Number" : "Text"} and ${typeof b === "number" ? "Number" : "Text"}.`);
        return node.op === "+" ? a + b : node.op === "-" ? a - b : node.op === "*" ? a * b : a / b;
      }
      switch (node.op) {
        case "=": return a === b;
        case "<>": return a !== b;
        case "<": return a < b;
        case ">": return a > b;
        case "<=": return a <= b;
        case ">=": return a >= b;
      }
    }
  }
  throw new PqError("Expression.Error: unsupported expression.");
}
