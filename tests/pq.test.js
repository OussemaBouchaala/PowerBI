import { test } from "node:test";
import assert from "node:assert/strict";
import { runQuery, sourceTable, convert, differences, STEPS } from "../public/js/pq/query.js";
import { parseM, evalM } from "../public/js/pq/m.js";

const T = (head, ...rows) => sourceTable([head, ...rows], true);
const go = (source, steps, queries) => runQuery({ name: "Orders", source, steps: steps.map(([type, params]) => ({ type, params })) }, queries);
const last = (r) => { assert.equal(r.error, null); return r.tables.at(-1); };
const rows = (...a) => last(go(...a)).rows;

test("headers, types and the M script", () => {
  const q = go(sourceTable([["Order", "Date", "City"], ["1", "03/01/2026", "Tunis"], ["2", "2026-01-04", "Sfax"]]), [
    ["promoteHeaders"], ["changeType", { col: "Order", to: "whole" }], ["changeType", { types: { Date: "date", City: "text" } }],
  ]);
  assert.deepEqual(last(q), { columns: ["Order", "Date", "City"], types: { Order: "whole", Date: "date", City: "text" }, rows: [[1, "2026-01-03", "Tunis"], [2, "2026-01-04", "Sfax"]] });
  assert.deepEqual(q.names, ["Promoted Headers", "Changed Type", "Changed Type1"]);
  assert.match(q.m, /#"Changed Type1" = Table\.TransformColumnTypes\(#"Changed Type", \{\{"Date", type date\}, \{"City", type text\}\}\)\nin\n {4}#"Changed Type1"$/);
});

test("conversions follow a French or Tunisian computer, and fail in the cell", () => {
  assert.deepEqual([convert("1 200,50", "number"), convert("2.6", "whole"), convert("", "number"), convert(7, "text")], [1200.5, 3, null, "7"]);
  assert.match(convert("n/a", "number").error, /couldn't convert to Number/);
  assert.match(convert("31/02/2026", "date").error, /Date value/);
});

test("an error cell can be replaced or its row removed, and stops a filter", () => {
  const t = T(["P", "Price"], ["a", "5"], ["b", "-"]), typed = ["changeType", { col: "Price", to: "number" }];
  assert.deepEqual(rows(t, [typed, ["removeErrors", { col: "Price" }]]), [["a", 5]]);
  assert.deepEqual(rows(t, [typed, ["replaceErrors", { col: "Price", replace: "0" }]]), [["a", 5], ["b", 0]]);
  const q = go(t, [typed, ["filterRows", { col: "Price", op: "is greater than", value: "1" }], ["sort", { col: "P", dir: "ascending" }]]);
  assert.equal(q.errorStep, 1);
  assert.match(q.m, /Table\.SelectRows\(#"Changed Type", each \[Price\] > 1\)/); // the script still shows every step
});

test("text steps carry the names Power Query gives them", () => {
  const q = go(T(["C"], [" amira ben salah "], ["YOUSSEF"]), [["transformText", { col: "C", fn: "trim" }], ["transformText", { col: "C", fn: "proper" }]]);
  assert.deepEqual(last(q).rows, [["Amira Ben Salah"], ["Youssef"]]);
  assert.deepEqual(q.names, ["Trimmed Text", "Capitalized Each Word"]);
});

test("replace values: part of a text column's cells, whole value elsewhere, and null", () => {
  const t = T(["S"], ["Biz"], ["Biz park"], [""]);
  assert.deepEqual(rows(t, [["replaceValues", { col: "S", find: "Biz", replace: "Business" }]]), [["Business"], ["Biz park"], [""]]);
  assert.deepEqual(rows(t, [["changeType", { col: "S", to: "text" }], ["replaceValues", { col: "S", find: "Biz", replace: "Business" }]]), [["Business"], ["Business park"], [""]]);
  const q = go(t, [["replaceValues", { col: "S", find: "", replace: "null" }], ["fillDown", { col: "S" }]]);
  assert.deepEqual(last(q).rows.at(-1), ["Biz park"]);
  assert.match(q.m, /Table\.ReplaceValue\(Source, "", null, Replacer\.ReplaceValue, \{"S"\}\)/);
  assert.deepEqual(rows(t, [["fillDown", { col: "S" }]]).at(-1), [""], "an empty text is not a null");
});

test("reshaping: unpivot, pivot, transpose, split, group", () => {
  const wide = T(["City", "Jan", "Feb"], ["Tunis", "1", "2"], ["Sfax", "3", null]);
  const long = [["unpivot", { keep: ["City"], attr: "Month", value: "Target" }], ["changeType", { col: "Target", to: "number" }]];
  assert.deepEqual(rows(wide, long), [["Tunis", "Jan", 1], ["Tunis", "Feb", 2], ["Sfax", "Jan", 3]]);
  assert.deepEqual(rows(wide, [...long, ["pivot", { col: "Month", value: "Target" }]]), [["Tunis", 1, 2], ["Sfax", 3, null]]);
  assert.deepEqual(rows(wide, [["transpose"]]), [["Tunis", "Sfax"], ["1", "3"], ["2", null]]);
  const split = go(T(["C", "N"], ["Tunis - TN", 1], ["Sfax", 2]), [["splitColumn", { col: "C", delimiter: " - ", names: "City" }]]);
  assert.deepEqual([last(split).columns, last(split).rows], [["City", "C.2", "N"], [["Tunis", "TN", 1], ["Sfax", null, 2]]]);
  assert.match(split.m, /\{"City", "C\.2"\}/);
  const orders = T(["City", "Amount"], ["Tunis", "10"], ["Sfax", "5"], ["Tunis", "20"]), sum = ["groupBy", { keys: ["City"], op: "sum", col: "Amount", name: "Total" }];
  assert.deepEqual(rows(orders, [["changeType", { col: "Amount", to: "whole" }], sum]), [["Tunis", 30], ["Sfax", 5]]);
  assert.match(rows(orders, [sum])[0][1].error, /number type before/);
});

test("merge needs exactly equal keys, repeats rows for repeated keys and never reuses a column name", () => {
  const sales = T(["Product", "Qty"], ["Helmet", 1], ["helmet ", 2]), products = T(["Product", "Category"], ["Helmet", "Accessories"], ["Helmet", "Gifts"]);
  const merge = (kind, cols = "Category") => ["merge", { query: "Products", leftKey: "Product", rightKey: "Product", cols, kind }];
  assert.deepEqual(rows(sales, [merge("left outer")], { Products: products }), [["Helmet", 1, "Accessories"], ["Helmet", 1, "Gifts"], ["helmet ", 2, null]]);
  assert.deepEqual(rows(sales, [merge("inner")], { Products: products }).length, 2);
  const anti = go(sales, [merge("left anti", [])], { Products: products });
  assert.deepEqual([last(anti).rows, anti.names], [[["helmet ", 2]], ["Merged Queries, Removed Columns"]]);
  const twice = go(sales, [merge("left outer", ["Product", "Category"])], { Products: products });
  assert.deepEqual(last(twice).columns, ["Product", "Qty", "Product.1", "Category"]);
  assert.match(twice.m, /#"Expanded Products" = Table\.ExpandTableColumn\(#"Merged Queries", "Products", \{"Product", "Category"\}, \{"Product\.1", "Category"\}\)/);
});

test("append matches columns by name", () => {
  assert.deepEqual(last(go(T(["P", "Quantity"], ["a", 1]), [["append", { query: "B" }]], { B: T(["P", "Qty"], ["b", 2]) })), { columns: ["P", "Quantity", "Qty"], types: {}, rows: [["a", 1, null], ["b", null, 2]] });
  assert.match(go(T(["P"], ["a"]), [["append", { query: "Nope" }]]).error, /matches no exports/);
});

test("custom columns in M", () => {
  const row = { Qty: 2, "Unit Price": 5.5, City: "sfax", None: null, Day: "2026-03-09", Bad: { error: "Oops" } };
  const is = (src, want) => assert.deepEqual(evalM(parseM(src), row), want, src);
  is("[Qty] * [Unit Price]", 11);
  is('if [Qty] > 1 and not (1 = 2) then "many" else "one"', "many");
  is('Text.Proper([City]) & " " & Text.From([Qty])', "Sfax 2");
  is("[Qty] + [None]", null);
  is('try Number.From("x") otherwise 0', 0);
  is("Date.Month([Day]) + Duration.Days(#date(2026, 3, 11) - [Day])", 5);
  is('List.Contains({"sfax", "tunis"}, [City])', true);
  for (const [src, message] of [['[City] & [Qty]', /operator & to types Text and Number/], ["[Bad] + 1", /Oops/], ["if [None] then 1 else 2", /null to type Logical/], ["Text.Upper([Qty])", /2 to type Text/], ["[Nope]", /'Nope' of the record/]]) {
    assert.throws(() => evalM(parseM(src), row), message, src);
  }
  for (const src of ["if 1 = 1 then 2", "text.upper([City])", '"open', "[Qty] *", "[Qty] [Qty]"]) assert.throws(() => parseM(src), /Expression\.(SyntaxError|Error)/, src);
});

test("rows can be compared in any order, with a hint on what differs", () => {
  const want = { ...T(["A", "B"], ["x", 1], ["y", 2]), types: { B: "number" } };
  assert.deepEqual(differences({ columns: ["B", "A"], types: {}, rows: [[2, "y"], [1, "x"]] }, want), []);
  assert.deepEqual(differences({ columns: ["A", "B"], types: {}, rows: [["x", 1], ["y", 3]] }, want, true), ['B should have the type Decimal number, and it is not set (Any).', 'No row reads "y", 2.', 'This row should be different: "y", 3.']);
});

test("every step has what its form and its script need", () => {
  for (const [id, s] of Object.entries(STEPS)) {
    assert.ok(s.group && s.label && s.name && s.run && s.m, id);
    for (const [key, kind, label, options] of s.fields) assert.ok(key && label && (kind !== "select" || options), `${id}.${key}`);
  }
});
