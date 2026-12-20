// Lesson format parser and a small, safe Markdown renderer (everything is escaped first).
//
// Lessons are split into parts on "## " headings. Blocks open with ":::name args" and close with ":::".
//   hook, analogy, key, mistake            styled callouts (Markdown inside)
//   reveal <title>                          collapsible
//   predict <question> --- <answer>         think first, then reveal
//   check                                   "? question", "- wrong", "* right", "> why"
//   cards                                   "question :: answer" per line (go to the Review deck)
//   explain <prompt> --- <model answer>     write an explanation; AI feedback or model answer
//   dax [by=Table[Col]] [filter=Table[Col]:value]   runnable DAX definitions shown as a matrix

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function inline(text) {
  let s = esc(text);
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, "$1<em>$2</em>");
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, t, u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`);
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[Number(i)]}</code>`);
  return s;
}

export function md(src) {
  const lines = String(src || "").replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const fence = line.match(/^```\s*([\w-]*)\s*$/);
    if (fence) {
      const lang = fence[1] || "text";
      const body = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) body.push(lines[i++]);
      i++;
      out.push(`<pre class="code" data-lang="${esc(lang)}"><code>${esc(body.join("\n"))}</code></pre>`);
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = Math.min(4, h[1].length + 1);
      out.push(`<h${level}>${inline(h[2])}</h${level}>`);
      i++;
      continue;
    }
    if (/^\|.*\|\s*$/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.trim().slice(1, -1).split("|").map((c) => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(rows[1] && /^[\s|:-]+$/.test(rows[1]) ? 2 : 1).map(cells);
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ""));
      out.push(`<ul>${items.map((t) => `<li>${inline(t)}</li>`).join("")}</ul>`);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+\.\s+/, ""));
      out.push(`<ol>${items.map((t) => `<li>${inline(t)}</li>`).join("")}</ol>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{1,4}\s|\||\s*[-*]\s+|\s*\d+\.\s+)/.test(lines[i])) para.push(lines[i++]);
    if (!para.length) para.push(lines[i++]);
    out.push(`<p>${inline(para.join(" "))}</p>`);
  }
  return out.join("\n");
}

// Parse a lesson into parts and blocks.
export function parseLesson(src) {
  const lines = String(src || "").replace(/\r\n/g, "\n").split("\n");
  const parts = [{ title: "", blocks: [] }];
  let buf = [];
  const flush = () => {
    const text = buf.join("\n").trim();
    if (text) parts[parts.length - 1].blocks.push({ type: "md", text });
    buf = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const open = line.match(/^:::(\w+)\s*(.*)$/);
    if (open && open[1]) {
      flush();
      const body = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") body.push(lines[i++]);
      parts[parts.length - 1].blocks.push(makeBlock(open[1], open[2].trim(), body.join("\n")));
      continue;
    }
    const h = line.match(/^##\s+(.*)$/);
    if (h) {
      flush();
      parts.push({ title: h[1].trim(), blocks: [] });
      continue;
    }
    buf.push(line);
  }
  flush();
  return parts.filter((p) => p.blocks.length || p.title);
}

function splitAnswer(body) {
  const k = body.split("\n").findIndex((l) => l.trim() === "---");
  if (k < 0) return [body.trim(), ""];
  const ls = body.split("\n");
  return [ls.slice(0, k).join("\n").trim(), ls.slice(k + 1).join("\n").trim()];
}

function makeBlock(type, arg, body) {
  switch (type) {
    case "hook": case "analogy": case "key": case "mistake":
      return { type, text: body.trim() };
    case "reveal":
      return { type, title: arg || "More", text: body.trim() };
    case "predict": {
      const [q, a] = splitAnswer(body);
      return { type, q: arg || q, answer: arg ? splitAnswer(body)[1] || body.trim() : a };
    }
    case "explain": {
      const [p, a] = splitAnswer(body);
      return { type, prompt: arg || p, model: a };
    }
    case "check": {
      const b = { type, q: "", options: [], why: "" };
      for (const l of body.split("\n")) {
        const m = l.match(/^\s*([?\-*>])\s?(.*)$/);
        if (!m) continue;
        if (m[1] === "?") b.q = m[2];
        else if (m[1] === "-") b.options.push({ text: m[2], correct: false });
        else if (m[1] === "*") b.options.push({ text: m[2], correct: true });
        else b.why += (b.why ? " " : "") + m[2];
      }
      return b;
    }
    case "cards":
      return {
        type,
        cards: body.split("\n").map((l) => l.split("::")).filter((p) => p.length === 2).map(([q, a]) => ({ q: q.trim(), a: a.trim() })),
      };
    case "dax": {
      const opts = {};
      for (const m of arg.matchAll(/(\w+)=(\S+)/g)) opts[m[1]] = m[2];
      return { type, by: opts.by || "", filter: opts.filter || "", code: body.trim() };
    }
    default:
      return { type: "md", text: body };
  }
}

// Stable id for a flashcard or check, so progress survives edits elsewhere in the lesson.
export function hashId(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

// Parse a lab brief into { intro, example, rest, hints[] }.
export function parseBrief(src) {
  const sections = { intro: [], example: [], rest: [], hints: [] };
  let cur = "intro";
  let restText = [];
  for (const line of String(src || "").replace(/\r\n/g, "\n").split("\n")) {
    const h = line.match(/^##\s+(.*)$/);
    if (h) {
      const t = h[1].trim().toLowerCase();
      if (t === "real example") { cur = "example"; continue; }
      if (t === "hints") { cur = "hints"; continue; }
      cur = "rest";
      restText.push(line);
      continue;
    }
    if (cur === "rest") restText.push(line);
    else if (cur === "hints") { const m = line.match(/^\s*-\s+(.*)$/); if (m) sections.hints.push(m[1]); }
    else sections[cur].push(line);
  }
  return { intro: sections.intro.join("\n").trim(), example: sections.example.join("\n").trim(), rest: restText.join("\n").trim(), hints: sections.hints };
}
