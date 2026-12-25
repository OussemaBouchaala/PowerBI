// Results as HTML: matrices, tables and simple SVG charts drawn at the size they are shown.

import { esc } from "./render.js";
import { isBlank, show } from "./dax/values.js";

export const VISUALS = [["bar", "Bar chart"], ["column", "Column chart"], ["line", "Line chart"], ["pie", "Pie chart"], ["card", "Card"], ["table", "Table"]];

/** A measure's value: "%" in its name shows it as a percentage. */
export const valueText = (name, v) => (isBlank(v) ? "" : name.includes("%") && Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : show(v));
/** A label, so a year stays 2026 and does not become 2,026. */
export const labelText = (v) => (isBlank(v) ? "(Blank)" : typeof v === "number" ? String(v) : show(v));
const isLabel = (col) => /(key|id|year|num)\]?$/i.test(col);

/** The result of engine.matrix(). With `pick`, every number is a button (data-row, data-col). */
export function matrixHtml({ by, measures, rows, total }, pick = false) {
  const cell = (v, r, c) => { const t = esc(valueText(measures[c], v)); return `<td>${pick ? `<button type="button" data-action="why" data-row="${r}" data-col="${c}" title="Why this number?">${t || "&nbsp;"}</button>` : t}</td>`; };
  const line = (head, values, r, cls = "") => `<tr${cls}><th scope="row">${esc(head)}</th>${values.map((v, c) => cell(v, r, c)).join("")}</tr>`;
  return `<div class="scroll"><table class="matrix${pick ? " pick" : ""}"><thead><tr><th scope="col">${esc(by?.col || "")}</th>${measures.map((m) => `<th scope="col">${esc(m)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((r, i) => line(labelText(r.key), r.values, i)).join("")}${line(by ? "Total" : "Result", total, -1, ' class="total"')}</tbody></table></div>`;
}
export function gridHtml({ head, rows }, { caption = "", marked = [], limit = 10 } = {}) {
  const cls = (c) => (marked.includes(c) ? ' class="hl"' : "");
  return `<div class="scroll"><table><caption>${esc(caption || `${rows.length} row${rows.length === 1 ? "" : "s"}`)}${rows.length > limit ? `, showing ${limit}` : ""}</caption><thead><tr>${head.map((c) => `<th scope="col"${cls(c)}>${esc(c)}</th>`).join("")}</tr></thead>
    <tbody>${rows.slice(0, limit).map((r) => `<tr>${r.map((v, i) => `<td${cls(head[i])}>${isBlank(v) ? "" : esc(isLabel(head[i]) ? labelText(v) : show(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
/** The first rows of a model table, calculated columns included. */
export const tableHtml = (engine, table, opts) => {
  const head = engine.columns(table), { length } = engine.model.tables[table];
  return gridHtml({ head, rows: Array.from({ length }, (_, i) => head.map((c) => engine.value(table, i, c))) }, { caption: `${table}: ${length} rows`, ...opts });
};

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
function scale(values, lo, hi) { // round steps, and always the zero line
  const max = Math.max(0, ...values), min = Math.min(0, ...values), rough = (max - min || 1) / 4, power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].find((k) => k * power >= rough) * power, from = Math.floor(min / step) * step, to = Math.ceil(max / step) * step || step;
  return { at: (v) => lo + ((v - from) / (to - from)) * (hi - lo), ticks: Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step) };
}
// A bar from x0 to x1 (or y0 to y1) with a rounded end.
function bar(from, to, start, size, horizontal) {
  const r = Math.min(4, Math.abs(to - from), size / 2) * Math.sign(to - from), q = Math.abs(r);
  return horizontal
    ? `M${from} ${start}H${to - r}q${r} 0 ${r} ${q}V${start + size - q}q0 ${q} ${-r} ${q}H${from}z`
    : `M${start} ${from}V${to - r}q0 ${r} ${q} ${r}H${start + size - q}q${q} 0 ${q} ${-r}V${from}z`;
}

/** rows: [{ key, values: [v] }]. With `field`, every mark is a button (data-key) and `picked` stays bright. */
export function chartHtml(type, { rows, measures: [measure], total }, { width = 560, field = "", picked = null } = {}) {
  const text = (v) => valueText(measure, v), axis = (v) => (measure.includes("%") ? `${Math.round(v * 100)}%` : Math.abs(v) >= 10_000 ? compact.format(v) : show(v));
  if (type === "card") return `<figure class="figure"><b>${esc(text(total[0]) || "(Blank)")}</b><figcaption>${esc(measure)}</figcaption></figure>`;
  const data = rows.map((r) => ({ key: labelText(r.key), raw: r.values[0], v: Number.isFinite(r.values[0]) ? r.values[0] : 0 }));
  if (!data.length) return `<p class="muted">Nothing to draw: put a column on the axis.</p>`;
  const W = Math.max(280, Math.min(width, 720)), w = (s) => 7 * s.length;
  const mark = (d, body, tip = `${text(d.raw)}|${d.key}`) => `<g class="mark${picked !== null && picked !== d.key ? " dim" : ""}" data-tip="${esc(tip)}"${field ? ` role="button" tabindex="0" aria-pressed="${picked === d.key}" aria-label="${esc(`${d.key}: ${text(d.raw)}`)}" data-action="pick" data-field="${esc(field)}" data-key="${esc(d.key)}"` : ""}>${body}</g>`;
  const svg = (h, body) => `<svg class="chart" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="${field ? "group" : "img"}" aria-label="${esc(`${measure} as a ${type} chart: ${data.slice(0, 12).map((d) => `${d.key} ${text(d.raw)}`).join(", ")}`)}">${body}</svg>`;

  if (type === "bar") {
    data.sort((a, b) => b.v - a.v);
    const left = Math.min(W * 0.4, 14 + Math.max(...data.map((d) => w(d.key)))), values = data.map((d) => d.v), room = Math.max(...data.map((d) => w(text(d.raw)))) + 10;
    const min = Math.min(0, ...values), max = Math.max(0, ...values) || 1, x = (v) => left + ((v - min) / (max - min)) * (W - left - room);
    return svg(data.length * 28 + 4, data.map((d, i) => mark(d, `<rect class="hit" x="0" y="${i * 28}" width="${W}" height="28"/>
      <text x="${left - 8}" y="${i * 28 + 18}" text-anchor="end">${esc(d.key)}</text><path class="s1" d="${bar(x(0), x(d.v), i * 28 + 4, 20, true)}"/>
      <text class="value" x="${x(Math.max(0, d.v)) + 6}" y="${i * 28 + 18}">${esc(text(d.raw))}</text>`)).join(""));
  }
  if (type === "pie") {
    const parts = data.length > 8 ? [...data.slice(0, 7), { key: "Other", v: data.slice(7).reduce((s, d) => s + d.v, 0) }] : data, sum = parts.reduce((s, d) => s + Math.max(0, d.v), 0) || 1;
    const r = Math.min(100, W / 4), c = r + 4, H = Math.max(2 * c, parts.length * 22 + 8), p = (a) => `${c + r * Math.sin(a)} ${c - r * Math.cos(a)}`;
    let a = 0;
    return svg(H, parts.map((d, i) => {
      const share = Math.max(0, d.v) / sum, from = a, to = (a += share * 2 * Math.PI), pct = `${(share * 100).toFixed(share < 0.1 ? 1 : 0)}%`;
      const slice = share > 0.9999 ? `<circle class="s${i + 1}" cx="${c}" cy="${c}" r="${r}"/>` : `<path class="s${i + 1} slice" d="M${c} ${c}L${p(from)}A${r} ${r} 0 ${share > 0.5 ? 1 : 0} 1 ${p(to)}z"/>`;
      return mark({ ...d, raw: d.v }, `${slice}<rect class="s${i + 1}" x="${2 * c + 16}" y="${i * 22 + 8}" width="10" height="10" rx="2"/><text x="${2 * c + 34}" y="${i * 22 + 17}">${esc(d.key)} · ${pct}</text>`, `${pct}|${d.key}: ${text(d.v)}`);
    }).join(""));
  }
  const H = 260, bottom = H - 26, { at: y, ticks } = scale(data.map((d) => d.v), bottom, 10), left = Math.max(...ticks.map((t) => w(axis(t)))) + 12;
  const slot = (W - left - 8) / data.length, x = (i) => left + (i + 0.5) * slot, every = Math.ceil((Math.max(...data.map((d) => w(d.key))) + 10) / slot), thick = Math.min(24, slot * 0.7);
  const grid = ticks.map((t) => `<line class="grid" x1="${left}" x2="${W - 8}" y1="${y(t)}" y2="${y(t)}"/><text x="${left - 8}" y="${y(t) + 4}" text-anchor="end">${esc(axis(t))}</text>`).join("");
  const names = data.map((d, i) => (i % every ? "" : `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(d.key)}</text>`)).join("");
  const line = type === "line" ? `<polyline class="line" points="${data.map((d, i) => `${x(i)},${y(d.v)}`).join(" ")}"/>` : "";
  return svg(H, grid + names + line + data.map((d, i) => mark(d, `<rect class="hit" x="${x(i) - slot / 2}" y="0" width="${slot}" height="${bottom}"/>${type === "line"
    ? `<line class="cross" x1="${x(i)}" x2="${x(i)}" y1="10" y2="${bottom}"/><circle class="s1 dot" cx="${x(i)}" cy="${y(d.v)}" r="4"/>`
    : `<path class="s1" d="${bar(y(0), y(d.v), x(i) - thick / 2, thick, false)}"/>`}`)).join(""));
}
