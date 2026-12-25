// Every lesson, lab brief and exam question is checked, and every formula in them runs.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { COURSE, LESSONS, MOCK, TRACKS } from "../public/js/curriculum.js";
import { LABS } from "../public/js/labs.js";
import { cardsOf, hashId, inline, md, parseBrief, parseLesson, parseQuestions } from "../public/js/render.js";
import { BASE, buildModel } from "../public/js/data.js";
import { build, readFilters, readRef } from "../public/js/dax/engine.js";

const model = buildModel();
const dir = (name) => new URL(`../public/content/${name}/`, import.meta.url);
const read = (name, id) => readFileSync(new URL(`${id}.md`, dir(name)), "utf8");
const names = (name) => readdirSync(dir(name)).map((f) => f.replace(/\.md$/, "")).sort();

function runDax(b) {
  const { engine, defined, errors } = build(model, b.code, BASE);
  assert.deepEqual(errors.map((e) => e.message), [], b.code);
  const measures = defined.filter((d) => !d.table).map((d) => d.name).filter((n) => n !== "Broken"); // lesson 10 shows an error on purpose
  if (!measures.length) return;
  const { rows, total } = engine.matrix({ by: b.by ? readRef(b.by) : null, measures, filters: readFilters(b.filter) });
  assert.ok(b.by ? rows.length : total.length, `no result: ${b.code}`);
}
function checkQuestion(q) {
  assert.ok(q.q && q.why, `needs a question and an explanation: ${q.q}`);
  assert.ok(q.options.length >= 3, `needs three options: ${q.q}`);
  assert.equal(q.options.filter((o) => o.correct).length, 1, `needs one right answer: ${q.q}`);
  assert.equal(new Set(q.options.map((o) => o.text)).size, q.options.length, `repeats an option: ${q.q}`);
}
const BLOCKS = ["md", "hook", "analogy", "key", "mistake", "reveal", "predict", "check", "cards", "explain", "dax", "report"];

test("the files match the course map", () => {
  assert.deepEqual(names("lessons"), LESSONS.map((l) => l.id).sort());
  assert.deepEqual(names("labs"), LABS.map((l) => l.id).sort());
  assert.deepEqual(names("exams"), TRACKS.map((t) => t.id).sort());
  assert.equal(new Set(COURSE.map((s) => s.href)).size, COURSE.length);
});

for (const { id } of LESSONS) test(`lesson ${id}`, () => {
  const parts = parseLesson(read("lessons", id)), blocks = parts.flatMap((p) => p.blocks), cards = cardsOf(parts);
  assert.ok(parts.length >= 4, "has several parts");
  assert.ok(cards.length >= 4 && new Set(cards.map((c) => hashId(c.q))).size === cards.length, "has flashcards, each once");
  assert.ok(blocks.some((b) => b.type === "check"), "has a question");
  assert.ok(blocks.some((b) => b.type === "explain" && b.model), "asks to explain, with a model answer");
  for (const b of blocks) {
    assert.ok(BLOCKS.includes(b.type), `unknown block ${b.type}`);
    if (b.type === "check") checkQuestion(b);
    if (b.type === "predict") assert.ok(b.q && b.answer, "a prediction has an answer");
    if (b.type === "dax") runDax(b);
  }
});

for (const { id } of LABS) test(`brief ${id}`, () => {
  const { intro, example, steps, hints } = parseBrief(read("labs", id));
  assert.ok(intro && example, "has an introduction and an example");
  for (const part of ["Your mission", "Steps", "Done when"]) assert.match(steps, new RegExp(`## ${part}`));
  if (!id.startsWith("v") || id === "v4-match-visuals") assert.ok(hints.length, "has a hint");
  for (const b of parseLesson(example).flatMap((p) => p.blocks)) if (b.type === "dax") runDax(b);
});

test("exams have enough good questions, each with a lesson to go back to", () => {
  const seen = new Set();
  for (const t of TRACKS) {
    const all = parseQuestions(read("exams", t.id));
    assert.ok(all.length >= Math.max(12, MOCK.draw[t.id] || 0), `${t.id}: ${all.length} questions`);
    for (const q of all) {
      checkQuestion(q);
      assert.ok(q.options.length >= 4, `needs four options: ${q.q}`);
      assert.ok(t.lessons.some((l) => l.id === q.lesson), `${t.id}: unknown lesson ${q.lesson}: ${q.q}`);
      assert.ok(!seen.has(q.q), `asked twice: ${q.q}`);
      seen.add(q.q);
    }
    for (const l of t.lessons) assert.ok(all.some((q) => q.lesson === l.id), `no question about ${l.id}`);
  }
});

test("Markdown escapes everything it shows", () => {
  for (const evil of ["<img src=x onerror=alert(1)>", "`<b>`", "| <i>a</i> |", "- <script>1</script>", "## <u>x</u>", "[a](javascript:alert(1))", '[a](https://x.tn/"onclick="1)'])
    assert.doesNotMatch(md(evil), /<(img|b|i|script|u)[ >]|href="javascript|"onclick/i, evil);
  assert.equal(inline("**a** and `b*c*`"), "<strong>a</strong> and <code>b*c*</code>");
});
