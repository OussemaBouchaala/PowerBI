// The M expressions of custom columns, e.g. [Quantity] * [Price] or if [City] = null then "?" else Text.Upper([City]).

import { tokenize, Parser } from "../lang.js";
import { MONTHS, isDate, iso, parts, addDays, daysBetween } from "../dax/values.js";

export class PqError extends Error {}
export const isNull = (v) => v === null || v === undefined;
export const isErr = (v) => Boolean(v?.error);
export const show = (v) => (isNull(v) ? "null" : isErr(v) ? "Error" : typeof v === "string" ? `"${v}"` : String(v));
export const proper = (s) => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase());
export const clean = (s) => s.replace(/\p{Cc}/gu, "");

const typeOf = (v) => (isNull(v) ? "Null" : { number: "Number", boolean: "Logical", string: "Text" }[typeof v] || "List");
const need = (type, v) => {
  if (type === "Date" ? isDate(v) : typeOf(v) === type) return v;
  throw new PqError(`Expression.Error: We cannot convert the value ${show(v)} to type ${type}.`);
};

const RULES = [
  [null, /\s+|\/\/.*|\/\*[^]*?\*\//y],
  ["num", /\d+(?:\.\d+)?/y, (m) => Number(m[0])],
  ["str", /"((?:[^"]|"")*)"/y, (m) => m[1].replaceAll('""', '"')],
  ["field", /\[(?:#"([^"]+)"|([^\]"]+))\]/y, (m) => (m[1] || m[2]).trim()],
  ["id", /#?[\p{L}_][\p{L}\d_.]*/uy],
  ["op", /<>|<=|>=|[-+*/&=<>(),{}]/y],
];

class M extends Parser {
  levels = [["or"], ["and"], ["=", "<>"], ["<", ">", "<=", ">="], ["+", "-", "&"], ["*", "/"]];
  fail(message) { throw new PqError(`Expression.SyntaxError: ${message}`); }
  expr() {
    if (this.take("try")) return { t: "try", e: this.expr(), other: this.take("otherwise") ? this.expr() : { t: "lit", v: null } };
    if (!this.take("if")) return this.binary();
    const node = { t: "if", test: this.expr() };
    this.expect("then"); node.yes = this.expr();
    this.expect("else"); node.no = this.expr(); // M always needs the else
    return node;
  }
  unary() {
    const op = this.take("-", "not");
    if (op) return { t: op, e: this.unary() };
    const t = this.toks[this.p++];
    if (t.k === "num" || t.k === "str") return { t: "lit", v: t.v };
    if (t.k === "field") return { t: "field", name: t.v };
    if (t.v === "(") { const e = this.expr(); this.expect(")"); return e; }
    if (t.v === "{") return { t: "list", items: this.list("}") };
    if (t.k !== "id") this.fail(t.k === "eof" ? "The formula ends too early." : `Unexpected "${t.v}".`);
    if (t.v in WORDS) return { t: "lit", v: WORDS[t.v] };
    if (!FUNCTIONS[t.v]) throw new PqError(`Expression.Error: The name '${t.v}' wasn't recognized. M is case-sensitive; this sandbox knows ${Object.keys(FUNCTIONS).join(", ")}.`);
    this.expect("(");
    return { t: "call", fn: t.v, args: this.list(")") };
  }
}
const WORDS = { null: null, true: true, false: false };

const orNull = (type, f) => (v, ...rest) => (isNull(v) ? null : f(need(type, v), ...rest));
const text = (f) => orNull("Text", f), number = (f) => orNull("Number", f), date = (f) => orNull("Date", f);
const FUNCTIONS = {
  "Text.Upper": text((s) => s.toUpperCase()),
  "Text.Lower": text((s) => s.toLowerCase()),
  "Text.Proper": text(proper),
  "Text.Trim": text((s) => s.trim()),
  "Text.Clean": text(clean),
  "Text.Length": text((s) => s.length),
  "Text.Start": text((s, n) => s.slice(0, n)),
  "Text.End": text((s, n) => s.slice(Math.max(0, s.length - n))),
  "Text.Middle": text((s, from, n = Infinity) => s.slice(from, from + n)), // counts from 0
  "Text.Contains": text((s, x) => s.includes(x)),
  "Text.StartsWith": text((s, x) => s.startsWith(x)),
  "Text.Replace": text((s, a, b) => s.replaceAll(a, b)),
  "Text.BeforeDelimiter": text((s, d) => s.split(d)[0]),
  "Text.AfterDelimiter": text((s, d) => s.split(d).slice(1).join(d)),
  "Text.From": (v) => (isNull(v) ? null : String(v)),
  "Number.From": (v) => {
    if (isNull(v)) return null;
    if (v !== "" && !isNaN(v)) return Number(v);
    throw new PqError(`DataFormat.Error: We couldn't convert to Number. Details: ${v}`);
  },
  "Number.Round": number((x, d = 0) => Math.round(x * 10 ** d) / 10 ** d),
  "Number.Abs": number(Math.abs),
  "#date": (y, m, d) => iso(y, m, d),
  "Date.Year": date((d) => parts(d)[0]),
  "Date.QuarterOfYear": date((d) => Math.ceil(parts(d)[1] / 3)),
  "Date.Month": date((d) => parts(d)[1]),
  "Date.MonthName": date((d) => MONTHS[parts(d)[1] - 1]),
  "Date.Day": date((d) => parts(d)[2]),
  "Date.AddDays": date((d, n) => addDays(d, n)),
  "Duration.Days": number((n) => n),
  "List.Contains": (list, v) => need("List", list).includes(v),
};
export const M_FUNCTIONS = Object.keys(FUNCTIONS);

export function parseM(src) {
  const p = new M(tokenize(src, RULES, (c) => { throw new PqError(`Expression.SyntaxError: ${c === '"' ? "A text value is missing its closing quote." : `Unexpected "${c}".`}`); }));
  const ast = p.expr();
  p.end();
  return ast;
}

/** Evaluates a parsed expression for one row, given as { column: value }. */
export function evalM(node, row) {
  const val = (n) => evalM(n, row);
  switch (node.t) {
    case "lit": return node.v;
    case "list": return node.items.map(val);
    case "field": {
      if (!Object.hasOwn(row, node.name)) throw new PqError(`Expression.Error: The field '${node.name}' of the record wasn't found.`);
      const v = row[node.name];
      if (isErr(v)) throw new PqError(v.error);
      return v ?? null;
    }
    case "-": { const v = val(node.e); return isNull(v) ? null : -need("Number", v); }
    case "not": return !need("Logical", val(node.e));
    case "if": return val(need("Logical", val(node.test)) ? node.yes : node.no);
    case "try": try { return val(node.e); } catch { return val(node.other); }
    case "call": return FUNCTIONS[node.fn](...node.args.map(val));
    case "bin": {
      const { op } = node, a = val(node.l);
      if (op === "and" || op === "or") return need("Logical", a) === (op === "or") ? a : need("Logical", val(node.r));
      const b = val(node.r);
      if (op === "=" || op === "<>") return (a === b) === (op === "=");
      if (isNull(a) || isNull(b)) return null; // null spreads through every other operator
      if (op === "-" && isDate(a) && isDate(b)) return daysBetween(b, a);
      if (typeOf(a) !== typeOf(b) || typeOf(a) !== (op === "&" ? "Text" : "<>=".includes(op[0]) ? typeOf(a) : "Number")) {
        throw new PqError(`Expression.Error: We cannot apply operator ${op} to types ${typeOf(a)} and ${typeOf(b)}.${op === "&" ? " Turn the number into text with Text.From()." : ""}`);
      }
      return { "&": a + b, "+": a + b, "-": a - b, "*": a * b, "/": a / b, "<": a < b, ">": a > b, "<=": a <= b, ">=": a >= b }[op];
    }
  }
}
