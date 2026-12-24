// Course texts: a small, safe Markdown renderer (everything is escaped first) and the parsers for lessons, briefs and exams.
//
// A lesson is split into parts on "## " headings. Blocks open with ":::name args" and close with ":::".
//   hook, analogy, key, mistake            callouts (Markdown inside)
//   reveal <title>                         collapsible
//   predict <question> --- <answer>        the answer is shown after a guess
//   check                                  "? question", "- wrong", "* right", "> why"
//   cards                                  "question :: answer" per line; they join the Review deck
//   explain <prompt> --- <model answer>    the learner writes, then compares or asks the tutor
//   dax [by=T[C]] [filter=T[C]:value]      runnable, editable DAX
//   report                                 a small report with cross-filtering

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]);
const linesOf = (src) => String(src || "").replace(/\r\n/g, "\n").split("\n");

/** Inline Markdown: code, bold, italics and http(s) links. */
export function inline(text) {
  const codes = [];
  return esc(text)
    .replace(/`([^`]+)`/g, (_, c) => `\0${codes.push(c) - 1}\0`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\0(\d+)\0/g, (_, i) => `<code>${codes[i]}</code>`);
}

const LIST = { ul: /^\s*[-*]\s+/, ol: /^\s*\d+\.\s+/ }, ROW = /^\|.*\|\s*$/, SPECIAL = /^(```|#{1,4}\s|\||\s*[-*]\s+|\s*\d+\.\s+)/;
export function md(src) {
  const lines = linesOf(src), out = [];
  const take = (while_) => { const got = []; while (lines.length && while_(lines[0])) got.push(lines.shift()); return got; };
  while (lines.length) {
    const line = lines[0], fence = line.match(/^```\s*([\w-]*)\s*$/), h = line.match(/^(#{1,4})\s+(.*)$/), list = Object.keys(LIST).find((k) => LIST[k].test(line));
    if (!line.trim()) lines.shift();
    else if (fence) {
      lines.shift();
      const body = take((l) => !/^```\s*$/.test(l));
      lines.shift();
      out.push(`<pre class="code" data-lang="${esc(fence[1] || "text")}"><code>${esc(body.join("\n"))}</code></pre>`);
    } else if (h) {
      const n = Math.min(4, h[1].length + 1);
      out.push(`<h${n}>${inline(h[2])}</h${n}>`);
      lines.shift();
    } else if (ROW.test(line)) {
      const [head, ...body] = take((l) => ROW.test(l)).filter((r) => !/^[\s|:-]+$/.test(r)).map((r) => r.trim().slice(1, -1).split("|").map((c) => inline(c.trim())));
      out.push(`<div class="scroll"><table><thead><tr><th>${head.join("</th><th>")}</th></tr></thead><tbody>${body.map((r) => `<tr><td>${r.join("</td><td>")}</td></tr>`).join("")}</tbody></table></div>`);
    } else if (list) out.push(`<${list}>${take((l) => LIST[list].test(l)).map((l) => `<li>${inline(l.replace(LIST[list], ""))}</li>`).join("")}</${list}>`);
    else {
      const first = lines.shift();
      out.push(`<p>${inline([first, ...take((l) => l.trim() && !SPECIAL.test(l))].join(" "))}</p>`);
    }
  }
  return out.join("\n");
}

/** Questions in the "? - * >" format; "@ lesson-id" says where to read more. */
export function parseQuestions(src) {
  const all = [];
  for (const line of linesOf(src)) {
    const [, mark, text] = line.match(/^\s*([?*>@-])\s+(.*)$/) || [];
    const last = all.at(-1);
    if (mark === "?") all.push({ q: text, options: [], why: "" });
    else if (!last || !mark) continue;
    else if (mark === ">") last.why = `${last.why} ${text}`.trim();
    else if (mark === "@") last.lesson = text.trim();
    else last.options.push({ text, correct: mark === "*" });
  }
  return all;
}

const BLOCKS = {
  reveal: (arg, body) => ({ title: arg || "More", text: body }),
  predict: (arg, body) => ({ q: arg, answer: body.replace(/^---\n/, "") }),
  explain: (arg, body) => ({ prompt: arg, model: body.replace(/^---\n/, "") }),
  check: (arg, body) => parseQuestions(body)[0],
  cards: (arg, body) => ({ cards: body.split("\n").map((l) => l.split("::").map((x) => x.trim())).filter((p) => p.length === 2).map(([q, a]) => ({ q, a })) }),
  dax: (arg, body) => ({ code: body, by: "", filter: "", ...Object.fromEntries([...arg.matchAll(/(\w+)=(\S+)/g)].map((m) => [m[1], m[2]])) }),
};
/** A text as parts: [{ title, blocks: [{ type, ... }] }]. */
export function parseLesson(src) {
  const parts = [{ title: "", blocks: [] }], lines = linesOf(src);
  let text = [];
  const flush = () => { const t = text.join("\n").trim(); if (t) parts.at(-1).blocks.push({ type: "md", text: t }); text = []; };
  while (lines.length) {
    const line = lines.shift(), open = line.match(/^:::(\w+)\s*(.*)$/), h = line.match(/^##\s+(.*)$/);
    if (open) {
      flush();
      const body = lines.splice(0, lines.findIndex((l) => l.trim() === ":::") + 1 || lines.length).filter((l) => l.trim() !== ":::").join("\n").trim();
      parts.at(-1).blocks.push({ type: open[1], ...(BLOCKS[open[1]]?.(open[2].trim(), body) || { text: body }) });
    } else if (h) { flush(); parts.push({ title: h[1].trim(), blocks: [] }); } else text.push(line);
  }
  flush();
  return parts.filter((p) => p.blocks.length || p.title);
}
export const cardsOf = (parts) => parts.flatMap((p) => p.blocks).flatMap((b) => b.cards || []);

/** A lab brief: { intro, example, steps, hints: [] }. The mission, steps and "done when" sections stay together. */
export function parseBrief(src) {
  const [intro, ...sections] = `\n${linesOf(src).join("\n")}`.split(/\n##\s+/);
  const out = { intro: intro.trim(), example: "", steps: "", hints: [] };
  for (const s of sections) {
    const [title, ...rest] = s.split("\n"), body = rest.join("\n").trim();
    if (/^real example$/i.test(title.trim())) out.example = body;
    else if (/^hints$/i.test(title.trim())) out.hints = body.split("\n").filter((l) => LIST.ul.test(l)).map((l) => l.replace(LIST.ul, ""));
    else out.steps += `\n\n## ${title.trim()}\n\n${body}`;
  }
  return { ...out, steps: out.steps.trim() };
}

/** Stable id of a flashcard or a check, so saved progress survives edits elsewhere in the lesson. */
export function hashId(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
