import { test } from "node:test";
import assert from "node:assert/strict";
import { buildModel } from "../public/js/data.js";
import { LABS } from "../public/js/labs.js";
import { LESSONS } from "../public/js/curriculum.js";
import { STEPS } from "../public/js/pq/query.js";
import { FUNCTIONS } from "../public/js/dax/functions.js";
import { checkLab, labQueries, solutionOf } from "../public/js/checks.js";

const model = buildModel();
const lab = (id) => LABS.find((l) => l.id === id);
const check = (id, work) => checkLab(lab(id), work, model);
const failed = (res) => res.results.filter((r) => !r.ok);

for (const l of LABS) {
  test(`lab ${l.id}: the solution passes, the starting point does not`, () => {
    assert.ok(LESSONS.some((x) => x.id === l.after), "belongs to a lesson");
    const good = checkLab(l, solutionOf(l), model);
    assert.ok(good.ok, JSON.stringify(failed(good)));
    assert.ok(!checkLab(l, l.starter ?? l.start, model).ok);
    for (const u of l.uses || []) assert.ok(FUNCTIONS[u] || STEPS[u], `${u} exists`);
  });
}

test("DAX: an equivalent formula passes, a hard-coded number or the wrong function does not", () => {
  assert.ok(check("d6-bike-sales", 'Bike Sales = CALCULATE(SUMX(Sales, Sales[Quantity] * Sales[UnitPrice]), Product[Category] = "Bikes")').ok);
  assert.match(failed(check("d6-bike-sales", "Bike Sales = 12345 // CALCULATE("))[0].message, /^For Customer\[City\] = \w+: expected [\d,.]+, got 12,345\.$/);
  const slash = "Total Cost = SUMX(Sales, Sales[Quantity] * Sales[UnitCost])\nProfit = [Total Sales] - [Total Cost]\nMargin % = [Profit] / [Total Sales]";
  assert.deepEqual(failed(check("d3-profit-margin", slash)).map((r) => r.name), ["Uses DIVIDE"]);
  assert.match(failed(check("d2-first-measures", "Total Sales = SUM(Sales[Amount]"))[0].message, /\)/, "a syntax error is reported");
  assert.match(failed(check("d14-allselected", "Selection Share % = DIVIDE([Total Sales], CALCULATE([Total Sales], ALL(Product)))"))[0].message, /Product\[Color\] = Black/);
});

test("DAX: a security rule is tried as each user", () => {
  const res = failed(check("g3-rls-rule", 'Customer[Visible] = Customer[City] = "Sfax"'));
  assert.deepEqual(res.map((r) => r.name), ["Customer[Visible] as karim@velotunis.tn", "Uses USERPRINCIPALNAME"]);
});

test("Power Query: the failing step, error cells and order mistakes are reported", () => {
  const { solution } = lab("p2-clean-customers");
  const early = [...solution.slice(0, 2), solution.at(-1), ...solution.slice(2, -1)];
  assert.ok(!check("p2-clean-customers", early).ok, "removing duplicates before fixing the case leaves one");
  assert.match(check("p2-clean-customers", [{ type: "removeColumns", params: { cols: ["Nope"] } }]).results[0].message, /wasn't found/);
  assert.equal(check("p3-fix-errors", [{ type: "promoteHeaders" }, { type: "changeType", params: { col: "Price", to: "number" } }]).results[0].name, "No error cells");
  assert.deepEqual(Object.keys(labQueries(lab("p6-append-merge"))), ["TunisSales", "SfaxSales", "Products"]);
});

test("modeling: flipped relationships are understood, extra or wrong ones are explained", () => {
  const { rels, dateTable } = solutionOf(lab("m1-build-star"));
  const flipped = rels.map((r) => ({ from: r.to, to: r.from, card: "one-to-many", dir: "single" }));
  assert.ok(check("m1-build-star", { rels: flipped, dateTable }).ok);
  assert.match(failed(check("m1-build-star", { rels: rels.map((r) => ({ ...r, dir: "both" })), dateTable }))[0].message, /single/);
  assert.match(failed(check("m1-build-star", { rels: [...rels, { from: "Sales[UnitPrice]", to: "Product[ListPrice]", card: "many-to-many", dir: "both" }], dateTable }))[0].message, /Remove/);
  const repaired = solutionOf(lab("m3-fix-model"));
  assert.match(failed(check("m3-fix-model", { ...repaired, rels: repaired.rels.map((r) => ({ ...r, inactive: false })) }))[0].message, /inactive/);
});

test("classify and visual labs explain wrong answers", () => {
  const facts = check("m2-fact-or-dimension", lab("m2-fact-or-dimension").items.map(() => "Fact"));
  assert.equal(failed(facts).length, 3);
  assert.match(failed(facts)[0].message, /Not “Fact”/);
  assert.ok(check("v1-trend", { visual: "column", axis: "Date[YearMonth]", measure: "Total Sales" }).ok);
  assert.deepEqual(failed(check("v3-kpi-card", { visual: "card", axis: "Date[Year]", measure: "Orders" })).map((r) => r.name), ["Axis"]);
});
