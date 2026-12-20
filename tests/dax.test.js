import { test } from "node:test";
import assert from "node:assert/strict";
import { buildModel } from "../public/js/data.js";
import { Engine, DaxError } from "../public/js/dax.js";

const model = buildModel();
const S = model.tables.Sales;
const P = new Map(model.tables.Product.map((p) => [p.ProductKey, p]));
const C = new Map(model.tables.Customer.map((c) => [c.CustomerKey, c]));
const amount = (r) => r.Quantity * r.UnitPrice;
const sum = (rows, f) => rows.reduce((s, r) => s + f(r), 0);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

function engine() {
  const e = new Engine(model);
  e.addColumn("Sales", "Amount", "Sales[Quantity] * Sales[UnitPrice]");
  e.addMeasure("Total Sales", "SUM(Sales[Amount])");
  return e;
}
const f = Engine.colFilter;

test("the dataset is deterministic and non-trivial", () => {
  assert.equal(buildModel().tables.Sales.length, S.length);
  assert.ok(S.length > 300);
  assert.equal(model.tables.Date.length, 730);
});

test("SUM, filters through relationships, and totals", () => {
  const e = engine();
  near(e.measure("Total Sales"), sum(S, amount));
  near(e.measure("Total Sales", [f("Product", "Category", "Bikes")]), sum(S.filter((r) => P.get(r.ProductKey).Category === "Bikes"), amount));
  near(e.measure("Total Sales", [f("Customer", "City", "Sfax"), f("Date", "Year", 2026)]),
    sum(S.filter((r) => C.get(r.CustomerKey).City === "Sfax" && r.OrderDate.startsWith("2026")), amount));
});

test("CALCULATE replaces a filter on the same column; KEEPFILTERS intersects", () => {
  const e = engine();
  e.addMeasure("Bikes", 'CALCULATE([Total Sales], Product[Category] = "Bikes")');
  e.addMeasure("Bikes kept", 'CALCULATE([Total Sales], KEEPFILTERS(Product[Category] = "Bikes"))');
  const bikes = e.measure("Total Sales", [f("Product", "Category", "Bikes")]);
  near(e.measure("Bikes", [f("Product", "Category", "Clothing")]), bikes);
  assert.equal(e.measure("Bikes kept", [f("Product", "Category", "Clothing")]), null);
});

test("ALL removes filters on its table only", () => {
  const e = engine();
  e.addMeasure("All P", "CALCULATE([Total Sales], ALL(Product))");
  const sfax = e.measure("Total Sales", [f("Customer", "City", "Sfax")]);
  near(e.measure("All P", [f("Product", "Category", "Bikes"), f("Customer", "City", "Sfax")]), sfax);
});

test("context transition: measure vs raw aggregation inside FILTER", () => {
  const e = engine();
  e.addMeasure("Wrong", "COUNTROWS(FILTER(Customer, SUM(Sales[Amount]) > 10000))");
  e.addMeasure("Right", "COUNTROWS(FILTER(Customer, [Total Sales] > 10000))");
  const per = new Map();
  for (const r of S) per.set(r.CustomerKey, (per.get(r.CustomerKey) || 0) + amount(r));
  const expected = [...per.values()].filter((v) => v > 10000).length;
  assert.equal(e.measure("Right"), expected || null);
  assert.equal(e.measure("Wrong"), model.tables.Customer.length);
});

test("calculated column with SUM sees everything; with CALCULATE sees its row", () => {
  const e = engine();
  e.addColumn("Customer", "Spend all", "SUM(Sales[Amount])");
  e.addColumn("Customer", "Spend", "CALCULATE(SUM(Sales[Amount]))");
  near(e.calc.Customer["Spend all"][0], sum(S, amount));
  const k = model.tables.Customer[0].CustomerKey;
  near(e.calc.Customer.Spend[0], sum(S.filter((r) => r.CustomerKey === k), amount));
});

test("SUMX, RELATED, DISTINCTCOUNT", () => {
  const e = engine();
  e.addMeasure("Cost", "SUMX(Sales, Sales[Quantity] * Sales[UnitCost])");
  e.addMeasure("List", "SUMX(Sales, Sales[Quantity] * RELATED(Product[ListPrice]))");
  e.addMeasure("Orders", "DISTINCTCOUNT(Sales[OrderID])");
  near(e.measure("Cost"), sum(S, (r) => r.Quantity * r.UnitCost));
  near(e.measure("List"), sum(S, (r) => r.Quantity * P.get(r.ProductKey).ListPrice));
  assert.equal(e.measure("Orders"), new Set(S.map((r) => r.OrderID)).size);
});

test("time intelligence: YTD and same period last year", () => {
  const e = engine();
  e.addMeasure("YTD", "TOTALYTD([Total Sales], 'Date'[Date])");
  e.addMeasure("LY", "CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date]))");
  e.addMeasure("LY2", "CALCULATE([Total Sales], DATEADD('Date'[Date], -1, YEAR))");
  const mar26 = [f("Date", "Year", 2026), f("Date", "Month", "Mar")];
  near(e.measure("YTD", mar26), sum(S.filter((r) => r.OrderDate >= "2026-01-01" && r.OrderDate <= "2026-03-31"), amount));
  near(e.measure("LY", mar26), sum(S.filter((r) => r.OrderDate.startsWith("2025-03")), amount));
  near(e.measure("LY2", [f("Date", "Year", 2026)]), sum(S.filter((r) => r.OrderDate.startsWith("2025")), amount));
  assert.equal(e.measure("LY", [f("Date", "Year", 2025), f("Date", "Month", "Jan")]), null);
});

test("RANKX over ALL ranks every product; over VALUES ranks 1", () => {
  const e = engine();
  e.addMeasure("Rank", "RANKX(ALL(Product[Product]), [Total Sales])");
  e.addMeasure("Rank1", "RANKX(VALUES(Product[Product]), [Total Sales])");
  const per = new Map();
  for (const r of S) { const n = P.get(r.ProductKey).Product; per.set(n, (per.get(n) || 0) + amount(r)); }
  const best = [...per.entries()].sort((a, b) => b[1] - a[1])[0][0];
  assert.equal(e.measure("Rank", [f("Product", "Product", best)]), 1);
  const ranks = [...per.keys()].map((n) => e.measure("Rank", [f("Product", "Product", n)]));
  assert.deepEqual([...ranks].sort((a, b) => a - b), ranks.map((_, i) => i + 1).sort((a, b) => a - b));
  assert.equal(e.measure("Rank1", [f("Product", "Product", [...per.keys()][3])]), 1);
});

test("VAR, DIVIDE, SWITCH(TRUE())", () => {
  const e = engine();
  e.addMeasure("Half", "VAR x = [Total Sales] RETURN DIVIDE(x, 2)");
  e.addMeasure("Zero", "DIVIDE([Total Sales], 0)");
  near(e.measure("Half"), sum(S, amount) / 2);
  assert.equal(e.measure("Zero"), null);
  e.addColumn("Product", "Band", 'SWITCH(TRUE(), Product[ListPrice] >= 1000, "Premium", Product[ListPrice] >= 60, "Mid", "Budget")');
  assert.deepEqual(e.calc.Product.Band, model.tables.Product.map((p) => (p.ListPrice >= 1000 ? "Premium" : p.ListPrice >= 60 ? "Mid" : "Budget")));
});

test("friendly errors for classic mistakes", () => {
  const e = engine();
  e.addMeasure("Bad", "Sales[Quantity]");
  assert.throws(() => e.measure("Bad"), (err) => err instanceof DaxError && /single value for column 'Quantity'/.test(err.message));
  assert.throws(() => e.addMeasure("X", "SUM(Sales[Quantity]"), DaxError);
  e.addMeasure("Loop", "[Loop] + 1");
  assert.throws(() => e.measure("Loop"), /circular/);
  assert.throws(() => e.evaluate('CALCULATE([Total Sales], Date[Year] = "2026")'), /comparison/);
});

test("matrix hides blank rows and sorts months by month number", () => {
  const e = engine();
  const m = e.matrix({ rows: { table: "Date", col: "Month" }, measures: ["Total Sales"], filters: [f("Date", "Year", 2026)] });
  assert.deepEqual(m.rows.map((r) => r.key).slice(0, 3), ["Jan", "Feb", "Mar"]);
  near(m.total[0], sum(S.filter((r) => r.OrderDate.startsWith("2026")), amount));
});
