// What the DAX and M parsers share: a tokenizer driven by regular expressions, and a precedence parser.

/** rules: [kind, sticky regex, read(match)]. A rule without a kind is skipped (spaces, comments). */
export function tokenize(src, rules, fail) {
  const toks = [];
  let pos = 0;
  next: while (pos < src.length) {
    for (const [k, re, read] of rules) {
      re.lastIndex = pos;
      const m = re.exec(src);
      if (!m) continue;
      if (k) toks.push({ k, v: read ? read(m) : m[0], pos, end: re.lastIndex });
      pos = re.lastIndex;
      continue next;
    }
    fail(src[pos], pos);
  }
  toks.push({ k: "eof", v: "", pos, end: pos });
  return toks;
}

/** Subclasses give `levels` (binary operators, loosest first), `unary()` for operands and `fail(message)`. */
export class Parser {
  constructor(toks) { this.toks = toks; this.p = 0; }
  get tok() { return this.toks[this.p]; }
  fold(word) { return word; }
  is(v, ahead = 0) {
    const t = this.toks[Math.min(this.p + ahead, this.toks.length - 1)];
    return (t.k === "op" || t.k === "id") && this.fold(t.v) === v;
  }
  take(...vs) {
    const v = vs.find((x) => this.is(x));
    if (v) this.p++;
    return v;
  }
  expect(v) {
    if (!this.take(v)) this.fail(this.tok.k === "eof" ? `The formula ends too early: "${v}" is missing.` : `Expected "${v}" but found "${this.tok.v}".`);
  }
  binary(n = 0) {
    if (n === this.levels.length) return this.unary();
    let l = this.binary(n + 1);
    for (let op; (op = this.take(...this.levels[n]));) l = { t: "bin", op, l, r: this.binary(n + 1) };
    return l;
  }
  /** Comma-separated expressions up to `close`; a missing one is kept as { t: "empty" }. */
  list(close) {
    const out = [];
    if (!this.is(close)) do out.push(this.is(",") || this.is(close) ? { t: "empty" } : this.expr()); while (this.take(","));
    this.expect(close);
    return out;
  }
  end() { if (this.tok.k !== "eof") this.fail(`Unexpected "${this.tok.v}" after the end of the formula.`, "Check for a missing operator or an extra bracket."); }
}
