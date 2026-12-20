import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { TRACKS, LABS } from "../public/js/curriculum.js";
import { EXAM_QUESTIONS } from "../public/js/exams.js";
import { parseLesson, parseBrief, md } from "../public/js/render.js";
import { buildModel } from "../public/js/data.js";
import { buildEngine, splitDefinitions } from "../public/js/checks.js";
import { Engine } from "../public/js/dax.js";

const model = buildModel();
const read = (p) => readFileSync(new URL(`../public/content/${p}`, import.meta.url), "utf8");

function runDaxBlock(b, where) {
  const { engine, errors, defined } = buildEngine(model, splitDefinitions(b.code));
  assert.deepEqual(errors.filter((e) => !/^Broken =/.test(e.text)), [], `${where}: definitions fail`);
  const measures = defined.filter((d) => d.kind === "measure").map((d) => d.name).filter((n) => n !== "Broken");
  if (!measures.length) return;
  const filters = [];
  if (b.filter) {
    const [ref, v] = b.filter.split(":");
    const m = ref.match(/^'?([^'\[]+)'?\[([^\]]+)\]$/);
    filters.push(Engine.colFilter(m[1], m[2], /^\d+$/.test(v) ? Number(v) : v));
  }
  const rows = b.by ? b.by.match(/^'?([^'\[]+)'?\[([^\]]+)\]$/) : null;
  const res = engine.matrix({ rows: rows ? { table: rows[1], col: rows[2] } : null, measures, filters });
  if (b.by) assert.ok(res.rows.length > 0, `${where}: matrix has rows`);
}

const ids = new Set();
for (const t of TRACKS) {
  for (const l of t.lessons) {
    test(`lesson ${l.id} parses, checks are well-formed, DAX blocks run`, () => {
      assert.ok(!ids.has(l.id), "unique id");
      ids.add(l.id);
      const parts = parseLesson(read(`lessons/${l.id}.md`));
      assert.ok(parts.length >= 3, "has several parts");
      const blocks = parts.flatMap((p) => p.blocks);
      assert.ok(blocks.some((b) => b.type === "cards" && b.cards.length >= 4), "has flashcards");
      assert.ok(blocks.some((b) => b.type === "check"), "has a check");
      assert.ok(blocks.some((b) => b.type === "explain" && b.model), "has an explain block with a model answer");
      for (const b of blocks) {
        if (b.type === "check") {
          assert.ok(b.q && b.why, `check has a question and an explanation: ${b.q}`);
          assert.ok(b.options.length >= 3, `at least 3 options: ${b.q}`);
          assert.equal(b.options.filter((o) => o.correct).length, 1, `exactly one right answer: ${b.q}`);
        }
        if (b.type === "predict") assert.ok(b.q && b.answer, "predict has question and answer");
        if (b.type === "dax") runDaxBlock(b, l.id);
        if (b.type === "md") assert.ok(!/<script/i.test(md(b.text)), "no raw HTML survives");
      }
    });
  }
}

test("every lesson file is in the curriculum", () => {
  const files = readdirSync(new URL("../public/content/lessons/", import.meta.url)).map((f) => f.replace(/\.md$/, ""));
  const known = new Set(TRACKS.flatMap((t) => t.lessons.map((l) => l.id)));
  assert.deepEqual(files.filter((f) => !known.has(f)), []);
});

for (const lab of LABS) {
  test(`brief ${lab.id} has an example, a mission and DAX that runs`, () => {
    const b = parseBrief(read(`labs/${lab.id}.md`));
    assert.ok(b.example, "has a Real example section");
    assert.match(b.rest, /## Your mission/);
    for (const p of parseLesson(b.example)) for (const blk of p.blocks) if (blk.type === "dax") runDaxBlock(blk, lab.id);
  });
}

test("exam questions are well-formed and answers are spread out", () => {
  const all = Object.values(EXAM_QUESTIONS).flat();
  for (const q of all) {
    assert.ok(q.answer >= 0 && q.answer < q.options.length, q.q);
    assert.ok(q.why, q.q);
  }
  for (const t of TRACKS) assert.ok(EXAM_QUESTIONS[t.id] && EXAM_QUESTIONS[t.id].length >= 3, t.id);
  assert.ok(existsSync(new URL("../public/index.html", import.meta.url)));
});

test("markdown escapes HTML and only links http(s)", () => {
  assert.equal(md("<img src=x onerror=alert(1)>"), "<p>&lt;img src=x onerror=alert(1)&gt;</p>");
  assert.ok(!md("[x](javascript:alert(1))").includes("href"));
  assert.ok(md("[x](https://learn.microsoft.com)").includes('href="https://learn.microsoft.com"'));
});
