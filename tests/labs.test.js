import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { buildModel } from "../public/js/data.js";
import { LABS, TRACKS } from "../public/js/curriculum.js";
import { checkDaxLab, checkPqLab, checkModelLab, checkClassifyLab, checkVisualLab, splitDefinitions } from "../public/js/checks.js";

const model = buildModel();
const lessonIds = new Set(TRACKS.flatMap((t) => t.lessons.map((l) => l.id)));

for (const lab of LABS) {
  test(`lab ${lab.id}: reference passes, empty attempt fails`, () => {
    assert.ok(lessonIds.has(lab.after), "lab is attached to a real lesson");
    assert.ok(existsSync(new URL(`../public/content/labs/${lab.id}.md`, import.meta.url)), "brief exists");
    let good, bad;
    if (lab.kind === "dax") {
      const sol = [...new Set(lab.expects.map((e) => (e.type === "column" ? `${e.table}[${e.name}] = ${e.reference}` : `${e.name} = ${e.reference}`)))];
      good = checkDaxLab(model, lab, sol.join("\n"));
      bad = checkDaxLab(model, lab, lab.starter || "");
    } else if (lab.kind === "pq") {
      good = checkPqLab(lab, lab.solution);
      bad = checkPqLab(lab, []);
    } else if (lab.kind === "model") {
      good = checkModelLab(lab, lab.expected.map((e) => ({ ...e, card: "many-to-one", dir: "single" })), lab.dateTable);
      bad = checkModelLab(lab, lab.expected.map((e) => ({ ...e, card: "many-to-one", dir: "both" })), lab.dateTable);
    } else if (lab.kind === "classify") {
      good = checkClassifyLab(lab, lab.items.map((i) => i.answer));
      bad = checkClassifyLab(lab, lab.items.map(() => "Fact"));
    } else {
      good = checkVisualLab(lab, { visual: lab.best, axis: lab.expected.axis[0], measure: lab.expected.measure[0] });
      bad = checkVisualLab(lab, { visual: "pie", axis: "Product[Color]", measure: "Margin %" });
    }
    assert.ok(good.ok, JSON.stringify(good.results.filter((r) => !r.ok)));
    assert.ok(!bad.ok);
  });
}

test("DAX checker rejects a hard-coded number and accepts an equivalent formula", () => {
  const lab = LABS.find((l) => l.id === "d6-bike-sales");
  const total = checkDaxLab(model, lab, 'Bike Sales = CALCULATE(SUMX(Sales, Sales[Quantity] * Sales[UnitPrice]), Product[Category] = "Bikes")');
  assert.ok(total.ok, JSON.stringify(total.results));
  const hard = checkDaxLab(model, lab, "Bike Sales = 12345");
  assert.ok(!hard.ok);
  const noCalc = checkDaxLab(model, LABS.find((l) => l.id === "d3-profit-margin"), "Total Cost = SUMX(Sales, Sales[Quantity] * Sales[UnitCost])\nProfit = [Total Sales] - [Total Cost]\nMargin % = [Profit] / [Total Sales]");
  assert.ok(!noCalc.ok, "Margin % with / instead of DIVIDE fails the 'Uses DIVIDE' check");
  assert.ok(noCalc.results.filter((r) => !r.ok).every((r) => r.name === "Uses DIVIDE"));
});

test("PQ checker reports the failing step and order mistakes", () => {
  const lab = LABS.find((l) => l.id === "p2-clean-customers");
  const wrongOrder = [lab.solution[0], lab.solution[1], { type: "removeDuplicates", params: { cols: ["Customer"] } }, ...lab.solution.slice(2, 6)];
  assert.ok(!checkPqLab(lab, wrongOrder).ok, "dedupe before fixing case leaves a duplicate");
  const broken = checkPqLab(lab, [{ type: "removeColumns", params: { cols: ["Nope"] } }]);
  assert.match(broken.results[0].message, /wasn't found/);
});

test("splitDefinitions keeps multi-line measures together", () => {
  const defs = splitDefinitions("YoY % =\nVAR a = 1\nVAR b = 2\nRETURN\n    DIVIDE(a, b)\nProduct[Band] =\nSWITCH(\n    TRUE(),\n    Product[ListPrice] >= 1000, \"P\",\n    \"B\"\n)\nTotal = 1");
  assert.equal(defs.length, 3);
  assert.match(defs[0], /^YoY %/);
  assert.match(defs[1], /SWITCH/);
});
