import { test } from "node:test";
import assert from "node:assert/strict";
import { buildModel } from "../public/js/data.js";
import { Engine, colFilter as f } from "../public/js/dax/engine.js";
import { DaxError, splitDefinitions } from "../public/js/dax/parse.js";
import { format, shift, period } from "../public/js/dax/values.js";

const model = buildModel();
const { Sales, Product, Customer, Stock, Date: Days } = model.tables;
const P = new Map(Product.map((p) => [p.ProductKey, p])), C = new Map(Customer.map((c) => [c.CustomerKey, c]));
const cat = (r) => P.get(r.ProductKey).Category;
const sum = (rows, get = (r) => r.Quantity * r.UnitPrice) => rows.reduce((s, r) => s + get(r), 0);
const sales = (test = () => true) => sum(Sales.filter(test));
const total = (group) => Object.groupBy(Sales, group);

function engine(...defs) {
  const e = new Engine(model);
  const { errors } = e.define(["Sales[Amount] = Sales[Quantity] * Sales[UnitPrice]", "Total Sales = SUM(Sales[Amount])", ...defs]);
  assert.deepEqual(errors, []);
  return e;
}
const run = (expr, filters) => engine().scalar(engine(`x = ${expr}`).measure("x", filters));
const is = (expr, want, filters) => {
  const got = run(expr, filters);
  if (typeof want === "number") assert.ok(typeof got === "number" && Math.abs(got - want) < 1e-6, `${expr} = ${got}, expected ${want}`);
  else assert.deepEqual(got, want, expr);
};
const bikes = [f("Product", "Category", "Bikes")], sfax = [f("Customer", "City", "Sfax")];
const month = (ym) => [f("Date", "YearMonth", ym)];

test("the dataset is always the same", () => {
  assert.deepEqual([Sales.length, Product.length, Customer.length, Days.length, Stock.length], [587, 14, 20, 730, 336]);
  assert.equal(sales(), 366240.5);
  assert.ok(Sales.every((r) => r.ShipDate === null || r.ShipDate > r.OrderDate));
});

test("filters travel from dimensions to the fact table", () => {
  is("[Total Sales]", sales());
  is("[Total Sales]", sales((r) => cat(r) === "Bikes"), bikes);
  is("[Total Sales]", sales((r) => C.get(r.CustomerKey).City === "Sfax" && r.OrderDate > "2026"), [...sfax, f("Date", "Year", 2026)]);
  is("COUNTROWS(Customer)", 20, bikes); // not from the fact to a dimension
});

test("CALCULATE replaces, adds and combines filters", () => {
  is('CALCULATE([Total Sales], Product[Category] = "Bikes")', sales((r) => cat(r) === "Bikes"), [f("Product", "Category", "Clothing")]);
  is('CALCULATE([Total Sales], KEEPFILTERS(Product[Category] = "Bikes"))', null, [f("Product", "Category", "Clothing")]);
  is("CALCULATE([Total Sales], Product[ListPrice] >= 60, Product[ListPrice] < 1000)", sales((r) => P.get(r.ProductKey).ListPrice >= 60 && P.get(r.ProductKey).ListPrice < 1000));
  is('CALCULATE([Total Sales], Product[Category] = "Bikes", Product[Category] = "Clothing")', null);
  is('CALCULATE([Total Sales], Product[Category] IN {"Bikes", "Clothing"})', sales((r) => ["Bikes", "Clothing"].includes(cat(r))));
  is('CALCULATE([Total Sales], Product[Color] = "Red" || Product[ListPrice] > 3000)', sales((r) => P.get(r.ProductKey).Color === "Red" || P.get(r.ProductKey).ListPrice > 3000));
  is("CALCULATE([Total Sales], Sales[Quantity] * Sales[UnitPrice] > 1000)", sales((r) => r.Quantity * r.UnitPrice > 1000));
  is('CALCULATE([Total Sales], TREATAS({"Bikes"}, Product[Category]))', sales((r) => cat(r) === "Bikes"));
  is('VAR s = [Total Sales] RETURN CALCULATE(s, Product[Category] = "Bikes")', sales()); // a variable is already computed
});

test("ALL and friends work on the expanded table", () => {
  const b = sales((r) => cat(r) === "Bikes");
  is("CALCULATE([Total Sales], ALL(Product))", sales((r) => C.get(r.CustomerKey).City === "Sfax"), [...bikes, ...sfax]);
  for (const all of ["ALL(Sales)", "REMOVEFILTERS(Sales)", "REMOVEFILTERS()"]) is(`CALCULATE([Total Sales], ${all})`, sales(), bikes);
  is("CALCULATE([Total Sales], FILTER(ALL(Sales), Sales[Quantity] >= 3))", sales((r) => r.Quantity >= 3), bikes);
  is("CALCULATE([Total Sales], ALLEXCEPT(Sales, Product[Category]))", b, [...bikes, ...sfax]);
  is("CALCULATE(COUNTROWS(Customer), Sales)", new Set(Sales.filter((r) => cat(r) === "Bikes").map((r) => r.CustomerKey)).size, bikes);
});

test("ALLSELECTED keeps the slicers and ISINSCOPE spots the total", () => {
  const e = engine("Share = DIVIDE([Total Sales], CALCULATE([Total Sales], ALLSELECTED(Product)))", "Level = IF(ISINSCOPE(Product[Category]), 1, 0)");
  const m = e.matrix({ by: { table: "Product", col: "Category" }, measures: ["Share", "Level"], filters: [f("Product", "Color", "Black", "Red")] });
  assert.ok(Math.abs(m.rows.reduce((s, r) => s + r.values[0], 0) - 1) < 1e-9);
  assert.deepEqual([...m.rows.map((r) => r.values[1]), m.total[1]], [1, 1, 1, 1, 0]);
});

test("context transition", () => {
  const per = Object.values(total((r) => r.CustomerKey)).map((rows) => sum(rows));
  is("COUNTROWS(FILTER(Customer, [Total Sales] > 10000))", per.filter((v) => v > 10000).length);
  is("COUNTROWS(FILTER(Customer, SUM(Sales[Amount]) > 10000))", 20); // no transition: every row sees the grand total
  is('COUNTROWS(FILTER(Product, CALCULATE([Total Sales], Product[Category] = "Bikes") > 0))', 4);
  is('SUMX(Product, IF(SELECTEDVALUE(Product[Category]) = "Bikes", 1, 0))', 0);
  is("AVERAGEX(VALUES(Customer[City]), [Total Sales])", sales() / 5);
  const e = engine("Customer[All] = SUM(Sales[Amount])", "Customer[Own] = CALCULATE(SUM(Sales[Amount]))");
  assert.equal(e.calc.Customer.All[0], sales());
  assert.equal(e.calc.Customer.Own[0], sales((r) => r.CustomerKey === 101));
});

test("aggregations and iterators", () => {
  is("SUMX(Sales, Sales[Quantity] * RELATED(Product[ListPrice]))", sum(Sales, (r) => r.Quantity * P.get(r.ProductKey).ListPrice));
  is("DISTINCTCOUNT(Sales[OrderID])", 391);
  is("COUNT(Product[Color])", 14);
  is("COUNTBLANK(Sales[ShipDate])", Sales.filter((r) => !r.ShipDate).length);
  is("MAXX(Sales, Sales[OrderDate])", "2026-12-31");
  is("MEDIAN(Product[ListPrice])", 70);
  is("ROUND(STDEV.P(Product[ListPrice]), 2)", 1134.21);
  const bySales = Object.entries(total(cat)).sort(([, a], [, b]) => sum(b) - sum(a)).map(([name]) => name).join(", ");
  is('CONCATENATEX(VALUES(Product[Category]), Product[Category], ", ", [Total Sales], DESC)', bySales);
  is("SUMX(Customer, COUNTROWS(RELATEDTABLE(Sales)))", 587);
  is("LOOKUPVALUE(Product[Color], Product[Product], \"Jersey\")", "Red");
});

test("tables: TOPN, SUMMARIZE, ADDCOLUMNS, set operations", () => {
  const perProduct = Object.values(total((r) => r.ProductKey)).map((rows) => sum(rows)).sort((a, b) => b - a);
  is("SUMX(TOPN(3, ALL(Product), [Total Sales]), [Total Sales])", perProduct[0] + perProduct[1] + perProduct[2]);
  is("COUNTROWS(SUMMARIZE(Sales, Customer[City], 'Date'[Year]))", 10);
  is('MAXX(ADDCOLUMNS(VALUES(Product[Category]), "S", [Total Sales]), [S])', sales((r) => cat(r) === "Bikes"));
  is("COUNTROWS(EXCEPT(ALL(Customer[City]), VALUES(Customer[City])))", 4, sfax);
  is("COUNTROWS(CALENDAR(DATE(2026, 1, 1), DATE(2026, 12, 31)))", 365);
  const e = engine();
  assert.deepEqual(e.grid(e.evaluate("TOPN(1, Product, Product[ListPrice])")).rows[0].slice(0, 2), [2, "Road Bike R2"]);
});

test("ranking keeps ties, counts a blank as 0 and reads its options", () => {
  const e = engine("Rank = RANKX(ALL(Product[Product]), [Total Sales])", "Rank here = RANKX(VALUES(Product[Product]), [Total Sales])");
  const m = e.matrix({ by: { table: "Product", col: "Product" }, measures: ["Total Sales", "Rank", "Rank here"] });
  const order = [...m.rows].sort((a, b) => b.values[0] - a.values[0]);
  assert.deepEqual(order.map((r) => r.values[1]), order.map((_, i) => i + 1));
  assert.ok(m.rows.every((r) => r.values[2] === 1));
  is("RANKX(ALL(Product), Product[ListPrice], 60, ASC, DENSE)", 6);
});

test("time intelligence", () => {
  const between = (a, b) => sales((r) => r.OrderDate >= a && r.OrderDate <= b);
  is("TOTALYTD([Total Sales], 'Date'[Date])", between("2026-01-01", "2026-03-31"), month("2026-03"));
  is("TOTALYTD([Total Sales], 'Date'[Date], \"06-30\")", between("2026-07-01", "2026-08-31"), month("2026-08"));
  is("TOTALQTD([Total Sales], 'Date'[Date], Product[Category] = \"Bikes\")", sales((r) => cat(r) === "Bikes" && r.OrderDate >= "2026-04-01" && r.OrderDate <= "2026-05-31"), month("2026-05"));
  is("CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date]))", between("2025-03-01", "2025-03-31"), month("2026-03"));
  is("CALCULATE([Total Sales], DATEADD('Date'[Date], -1, MONTH))", between("2026-02-01", "2026-02-28"), month("2026-03"));
  is("CALCULATE([Total Sales], DATEADD('Date'[Date], 1, MONTH))", between("2026-03-01", "2026-03-31"), month("2026-02")); // a whole month stays whole
  is("CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date]))", null, month("2025-01"));
  is("CALCULATE([Total Sales], DATESINPERIOD('Date'[Date], MAX('Date'[Date]), -3, MONTH))", between("2026-03-01", "2026-05-31"), month("2026-05"));
  is("CALCULATE([Total Sales], PREVIOUSQUARTER('Date'[Date]))", between("2026-01-01", "2026-03-31"), month("2026-05"));
  is("CALCULATE([Total Sales], PARALLELPERIOD('Date'[Date], -1, YEAR))", between("2025-01-01", "2025-12-31"), month("2026-05"));
  is("COUNTROWS(FILTER(Sales, Sales[OrderDate] > DATE(2026, 12, 31) - 30))", Sales.filter((r) => r.OrderDate > "2026-12-01").length);
  is("DATEDIFF(DATE(2025, 12, 31), DATE(2026, 1, 1), YEAR)", 1);
});

test("role-playing dates and semi-additive stock", () => {
  is("CALCULATE([Total Sales], USERELATIONSHIP(Sales[ShipDate], 'Date'[Date]))", sales((r) => r.ShipDate?.startsWith("2026-03")), month("2026-03"));
  const at = (d) => sum(Stock.filter((r) => r.Date === d), (r) => r.Units);
  is("CALCULATE(SUM(Stock[Units]), LASTDATE('Date'[Date]))", at("2026-12-31"), [f("Date", "Year", 2026)]);
  is("LASTNONBLANKVALUE('Date'[Date], SUM(Stock[Units]))", at("2025-12-31"), [f("Date", "Year", 2025)]);
});

test("values, operators and text", () => {
  is("ROUND(-2.5, 0)", -3);
  is("ROUND(1.005, 2)", 1.01);
  is("DIVIDE(1, 0)", null);
  is("DIVIDE(1, 0, 5)", 5);
  is("BLANK() + 1", 1);
  is("BLANK() = 0", true);
  is("BLANK() == 0", false);
  is('"a" & 1 & "b"', "a1b");
  is("NOT 1 = 2", true);
  is('IFERROR("x" * 1, 1)', 1);
  is('FORMAT(0.256, "0.0%")', "25.6%");
  is('FORMAT(DATE(2026, 3, 9), "ddd d mmm yyyy")', "Mon 9 Mar 2026");
  is('SUBSTITUTE(UPPER("velo"), "V", "W")', "WELO");
  is('SWITCH(TRUE(), 1 > 2, "a", 2 > 1, "b", "c")', "b");
  assert.equal(format(1234.5, "#,0.00"), "1,234.50");
  assert.equal(shift("2026-02-28", 12, "MONTH"), "2027-02-28");
  assert.deepEqual(period("2026-05-10", "QUARTER", -1), ["2026-01-01", "2026-03-31"]);
});

test("clear errors for classic mistakes", () => {
  for (const [expr, message] of [
    ["Sales[Quantity] * 2", /single value for column 'Quantity'/],
    ["SUM(Sales[Quantity]", /"\)" is missing/],
    ["SUM(Sales[Amoun])", /'Amoun' in table 'Sales' cannot be found/],
    ["SUMM(Sales[Amount])", /function SUMM is not available/],
    ["SUM(Product[Color])", /numbers/],
    ["VALUES(Product[Category])", /table of multiple values/],
    ["CALCULATE([Total Sales], [Total Sales] > 5)", /cannot use the measure/],
    ['CALCULATE([Total Sales], Product[Color] = "Red" || Customer[City] = "Sfax")', /columns of one table/],
    ['CALCULATE([Total Sales], Date[Year] = "2026")', /comparing a number with text/],
    ["TOTALYTD([Total Sales], Sales[OrderDate])", /marked date table/],
    ["VAR a = 1", /RETURN/],
    ["[x] + 1", /circular/],
    ["IF(1)", /1 argument/],
  ]) assert.throws(() => run(expr), (e) => (e instanceof DaxError || e.name === "AssertionError") && message.test(e.message + (e.actual?.[0]?.message || "")), expr);
});

test("a matrix hides blank rows, sorts months by number and computes its total on its own", () => {
  const e = engine("Customers = DISTINCTCOUNT(Sales[CustomerKey])");
  const m = e.matrix({ by: { table: "Date", col: "Month" }, measures: ["Total Sales", "Customers"], filters: [f("Date", "Year", 2026)] });
  assert.deepEqual(m.rows.map((r) => r.key).slice(0, 3), ["Jan", "Feb", "Mar"]);
  assert.equal(m.total[0], sales((r) => r.OrderDate > "2026"));
  assert.ok(m.rows.reduce((s, r) => s + r.values[1], 0) > m.total[1]);
});

test("explain lists the filter context of each CALCULATE and the rows it reads", () => {
  const e = engine("Share = DIVIDE([Total Sales], CALCULATE([Total Sales], ALL(Product)))");
  const { value, steps } = e.explain("Share", bikes);
  assert.ok(Math.abs(value - 294220 / 366240.5) < 1e-9);
  assert.deepEqual(steps.map((s) => [s.filters.length, s.read]), [[1, [["Sales", Sales.filter((r) => cat(r) === "Bikes").length]]], [0, [["Sales", 587]]]]);
});

test("an editor's text is split into definitions", () => {
  const defs = splitDefinitions('YoY % =\nVAR a = 1\nVAR b = 2\nRETURN\n    DIVIDE(a, b)\nProduct[Band] =\nSWITCH(\nTRUE(),\nProduct[ListPrice] >= 1000, "P",\n"B"\n)\n// a comment = ignored\nTotal = 1\n\nEVALUATE Product');
  assert.deepEqual(defs.map((d) => d.split("\n")[0]), ["YoY % =", "Product[Band] =", "Total = 1", "EVALUATE Product"]);
  const { defined, errors } = engine().define(["Nameless", "A = SUM(", "Sales[Quantity] = 1", "B := 2"]);
  assert.deepEqual([defined.map((d) => d.name), errors.length], [["B"], 3]);
});
