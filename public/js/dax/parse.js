// DAX source text -> syntax tree, and an editor's text -> separate definitions.

import { tokenize, Parser } from "../lang.js";

export class DaxError extends Error {
  constructor(message, hint = "") {
    super(message);
    this.hint = hint;
  }
}

const RULES = [
  [null, /\s+|(?:\/\/|--).*|\/\*[^]*?(?:\*\/|$)/y],
  ["num", /(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/iy, (m) => Number(m[0])],
  ["str", /"((?:[^"]|"")*)"/y, (m) => m[1].replaceAll('""', '"')],
  ["table", /'((?:[^']|'')*)'/y, (m) => m[1].replaceAll("''", "'")],
  ["bracket", /\[((?:[^\]]|\]\])*)\]/y, (m) => m[1].replaceAll("]]", "]").trim()],
  ["id", /[\p{L}_][\p{L}\d_.]*/uy],
  ["op", /&&|\|\||<=|>=|<>|==|[-+*/^&=<>(),;{}]/y, (m) => (m[0] === ";" ? "," : m[0])], // ";" separates arguments on French systems
];
const OPEN = { '"': 'A text value is missing its closing quote ".', "'": "A table name is missing its closing quote '.", "[": "A column or measure name is missing its closing bracket ]." };

class Dax extends Parser {
  levels = [["||"], ["&&"], ["=", "==", "<>", "<", ">", "<=", ">=", "IN"], ["&"], ["+", "-"], ["*", "/"]];
  fold(word) { return word.toUpperCase(); }
  fail(message, hint) { throw new DaxError(message, hint); }
  expr() {
    const vars = [];
    while (this.take("VAR")) {
      if (this.tok.k !== "id") this.fail("VAR must be followed by a variable name.");
      const name = this.toks[this.p++].v.toLowerCase();
      this.expect("=");
      vars.push({ name, e: this.expr() });
    }
    if (!vars.length) return this.binary();
    if (!this.take("RETURN")) this.fail("Every VAR block needs a RETURN.", "Write VAR x = ... then RETURN x.");
    return { t: "var", vars, e: this.expr() };
  }
  binary(n = 0) {
    // NOT binds looser than comparisons: NOT a = b means NOT (a = b).
    if (n === 2 && this.is("NOT") && !this.is("(", 1)) { this.p++; return { t: "not", e: this.binary(2) }; }
    return super.binary(n);
  }
  unary() {
    const sign = this.take("-", "+");
    if (sign) { const e = this.unary(); return sign === "-" ? { t: "neg", e } : e; }
    const l = this.primary();
    return this.take("^") ? { t: "bin", op: "^", l, r: this.unary() } : l;
  }
  primary() {
    const t = this.toks[this.p++];
    const column = this.tok?.k === "bracket" && this.tok.pos === t.end;
    if (t.k === "num" || t.k === "str") return { t: "lit", v: t.v };
    if (t.k === "bracket") return { t: "ref", name: t.v };
    if ((t.k === "table" || t.k === "id") && column) return { t: "col", table: t.v, col: this.toks[this.p++].v };
    if (t.k === "table") return { t: "name", name: t.v };
    if (t.k === "id") {
      if (this.take("(")) return { t: "call", fn: t.v.toUpperCase(), args: this.list(")") };
      return /^(true|false)$/i.test(t.v) ? { t: "lit", v: /^t/i.test(t.v) } : { t: "name", name: t.v };
    }
    if (t.v === "(") { const e = this.expr(); this.expect(")"); return e; }
    if (t.v === "{") return { t: "set", items: this.list("}") };
    this.p--;
    return this.fail(t.k === "eof" ? "The formula ends too early." : `Unexpected "${t.v}".`);
  }
}

export function parse(src) {
  const p = new Dax(tokenize(src, RULES, (c) => { throw new DaxError(OPEN[c] || `Unexpected character "${c}".`); }));
  const ast = p.expr();
  p.end();
  return ast;
}

// "Total Sales = ...", "Total Sales := ..." or "Sales[Amount] = ..." at the start of a definition.
const HEAD = /^(?!(?:VAR|RETURN)\b)(?:(?:'([^']+)'|([\p{L}_]\w*))\s*\[([^\]]+)\]|\[?([\p{L}_%#][^=:()[\]{}"'<>]*(?:\s\([^()"=]*\)[^=:()[\]{}"'<>]*)?)\]?)\s*:?=(?!=)/iu;

/** Splits an editor's text into definitions. A line starts one when it looks like `Name =`, is not indented and is
    outside every bracket; any other line continues the definition above it. */
export function splitDefinitions(code) {
  const defs = [];
  let depth = 0;
  for (const line of code.split(/\r?\n/)) {
    const bare = line.replace(/"(?:[^"]|"")*"?/g, '""').replace(/(\/\/|--).*/, "");
    const waiting = defs.length && /^[^=]*=\s*$/.test(defs.at(-1).bare); // "Name =" with its formula still to come
    if (bare.trim() && (!defs.length || (depth <= 0 && !waiting && (HEAD.test(line) || /^EVALUATE\b/i.test(line))))) { defs.push({ text: line, bare }); depth = 0; }
    else if (defs.length) { defs.at(-1).text += `\n${line}`; defs.at(-1).bare += ` ${bare}`; }
    depth += (bare.match(/[({]/g) || []).length - (bare.match(/[)}]/g) || []).length;
  }
  return defs.map((d) => d.text.trim());
}

/** One definition -> { kind: "column" | "measure" | "table", table?, name, expr }. */
export function readDefinition(text) {
  const table = text.match(/^EVALUATE\b/i);
  if (table) return { kind: "table", name: "Result", expr: text.slice(table[0].length) };
  const m = text.match(HEAD);
  if (!m) throw new DaxError("Give your formula a name, like: Total Sales = SUM(Sales[Quantity]).");
  const expr = text.slice(m[0].length);
  return m[3] ? { kind: "column", table: m[1] || m[2], name: m[3].trim(), expr } : { kind: "measure", name: m[4].trim(), expr };
}
