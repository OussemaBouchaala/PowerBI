// Rendering helpers for sandbox results: a Power BI-like matrix, simple SVG charts, and table previews.

import { esc } from "./render.js";
import { fmtValue } from "./checks.js";

const isPct = (name) => /%/.test(name);

export function fmtMeasure(name, v) {
  if (v === null || v === undefined) return "";
  if (typeof v === "number" && isPct(name) && isFinite(v)) return (v * 100).toFixed(1) + "%";
  return fmtValue(v);
}

export function matrixHtml(result, rowLabel) {
  const head = `<tr><th scope="col">${esc(rowLabel || "")}</th>${result.measures.map((m) => `<th scope="col" class="num">${esc(m)}</th>`).join("")}</tr>`;
  const rows = result.rows.map((r) => `<tr><th scope="row">${esc(fmtValue(r.key))}</th>${r.values.map((v, i) => `<td class="num">${esc(fmtMeasure(result.measures[i], v))}</td>`).join("")}</tr>`).join("");
  const total = `<tr class="total"><th scope="row">Total</th>${result.total.map((v, i) => `<td class="num">${esc(fmtMeasure(result.measures[i], v))}</td>`).join("")}</tr>`;
  return `<div class="table-wrap"><table class="matrix">${`<thead>${head}</thead>`}<tbody>${rows}${total}</tbody></table></div>`;
}

export function tablePreviewHtml(engine, table, highlight = [], limit = 8) {
  const cols = engine.columns(table);
  const rows = engine.model.tables[table].slice(0, limit).map((_, i) => cols.map((c) => engine.value(table, i, c)));
  return `<div class="table-wrap"><table class="preview"><caption>${esc(table)}: first ${Math.min(limit, engine.model.tables[table].length)} of ${engine.model.tables[table].length} rows</caption><thead><tr>${cols.map((c) => `<th scope="col"${highlight.includes(c) ? ' class="hl"' : ""}>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v, k) => `<td${highlight.includes(cols[k]) ? ' class="hl"' : ""}>${esc(fmtValue(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

// type: bar | column | line | pie | card | table
export function chartSvg(type, rows, measure, total) {
  const W = 560, H = 280;
  const vals = rows.map((r) => (typeof r.values[0] === "number" && isFinite(r.values[0]) ? r.values[0] : 0));
  const labels = rows.map((r) => fmtValue(r.key));
  const title = `${measure}${labels.length ? " by category" : ""}`;
  if (type === "card") {
    const v = total && total[0];
    return `<div class="card-visual" role="img" aria-label="${esc(measure)}: ${esc(fmtMeasure(measure, v))}"><div class="card-value">${esc(fmtMeasure(measure, v))}</div><div class="card-label">${esc(measure)}</div></div>`;
  }
  if (!rows.length) return `<p class="muted">Choose an axis field to draw this chart.</p>`;
  const max = Math.max(...vals, 0) || 1;
  const min = Math.min(...vals, 0);
  const span = max - min || 1;
  const parts = [];
  if (type === "bar") {
    const sorted = rows.map((r, i) => ({ l: labels[i], v: vals[i], raw: r.values[0] })).sort((a, b) => b.v - a.v);
    const bh = Math.min(28, (H - 20) / sorted.length - 4);
    const lw = 130;
    sorted.forEach((d, i) => {
      const y = 10 + i * (bh + 4);
      const w = Math.max(0, ((d.v - Math.min(0, min)) / span) * (W - lw - 80));
      parts.push(`<text x="${lw - 6}" y="${y + bh / 2 + 4}" text-anchor="end" class="lbl">${esc(d.l)}</text>`);
      parts.push(`<rect x="${lw}" y="${y}" width="${w}" height="${bh}" class="bar${i === 0 ? " hi" : ""}"><title>${esc(d.l)}: ${esc(fmtMeasure(measure, d.raw))}</title></rect>`);
      parts.push(`<text x="${lw + w + 4}" y="${y + bh / 2 + 4}" class="val">${esc(fmtMeasure(measure, d.raw))}</text>`);
    });
    const h = 20 + sorted.length * (bh + 4);
    return `<svg viewBox="0 0 ${W} ${h}" class="chart" role="img" aria-label="Bar chart of ${esc(title)}">${parts.join("")}</svg>`;
  }
  if (type === "pie") {
    const totalV = vals.reduce((s, v) => s + Math.max(0, v), 0) || 1;
    let a0 = -Math.PI / 2;
    const cx = 140, cy = 140, r = 110;
    rows.forEach((row, i) => {
      const frac = Math.max(0, vals[i]) / totalV;
      const a1 = a0 + frac * 2 * Math.PI;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const p = `M${cx},${cy} L${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)} A${r},${r} 0 ${large} 1 ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)} Z`;
      parts.push(`<path d="${p}" class="slice s${i % 8}"><title>${esc(labels[i])}: ${(frac * 100).toFixed(1)}%</title></path>`);
      parts.push(`<rect x="300" y="${20 + i * 20}" width="12" height="12" class="slice s${i % 8}"></rect><text x="318" y="${31 + i * 20}" class="lbl">${esc(labels[i])} (${(frac * 100).toFixed(0)}%)</text>`);
      a0 = a1;
    });
    return `<svg viewBox="0 0 ${W} ${Math.max(H, 40 + rows.length * 20)}" class="chart" role="img" aria-label="Pie chart of ${esc(title)}">${parts.join("")}</svg>`;
  }
  // column and line share axes
  const left = 60, bottom = H - 40, top = 16, right = W - 10;
  const x = (i) => left + ((i + 0.5) * (right - left)) / rows.length;
  const y = (v) => bottom - ((v - min) / span) * (bottom - top);
  parts.push(`<line x1="${left}" y1="${y(0)}" x2="${right}" y2="${y(0)}" class="axis"/>`);
  parts.push(`<text x="${left - 6}" y="${y(max) + 4}" text-anchor="end" class="val">${esc(fmtMeasure(measure, max))}</text>`);
  const step = Math.ceil(rows.length / 12);
  rows.forEach((_, i) => {
    if (i % step === 0) parts.push(`<text x="${x(i)}" y="${bottom + 16}" text-anchor="middle" class="lbl">${esc(labels[i])}</text>`);
  });
  if (type === "column") {
    const bw = Math.max(4, ((right - left) / rows.length) * 0.7);
    rows.forEach((row, i) => {
      parts.push(`<rect x="${x(i) - bw / 2}" y="${Math.min(y(vals[i]), y(0))}" width="${bw}" height="${Math.abs(y(vals[i]) - y(0))}" class="bar"><title>${esc(labels[i])}: ${esc(fmtMeasure(measure, row.values[0]))}</title></rect>`);
    });
  } else {
    const pts = rows.map((_, i) => `${x(i)},${y(vals[i])}`).join(" ");
    parts.push(`<polyline points="${pts}" class="line"/>`);
    rows.forEach((row, i) => parts.push(`<circle cx="${x(i)}" cy="${y(vals[i])}" r="3.5" class="dot"><title>${esc(labels[i])}: ${esc(fmtMeasure(measure, row.values[0]))}</title></circle>`));
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${type === "line" ? "Line" : "Column"} chart of ${esc(title)}">${parts.join("")}</svg>`;
}
