// The DAX sandbox: any measure or column over the course's model, with its fields and functions at hand.

import { esc } from "../render.js";
import { on } from "../ui.js";
import { BASE, getModel } from "../data.js";
import { FUNCTIONS } from "../dax/functions.js";
import { getState, update } from "../store.js";
import { daxCell } from "../cell.js";
import { fieldList } from "../workspaces.js";
import { build } from "../dax/engine.js";

const EXAMPLE = `// One definition after the other. Indent the lines that continue a formula.
Sales = [Total Sales]
Sales LY = CALCULATE([Total Sales], SAMEPERIODLASTYEAR('Date'[Date]))
YoY % = DIVIDE([Total Sales] - [Sales LY], [Sales LY])
`;
const functionsHtml = (query) => {
  const found = Object.values(FUNCTIONS).filter((f) => `${f.name} ${f.help} ${f.group}`.toLowerCase().includes(query.toLowerCase()));
  return Object.entries(Object.groupBy(found, (f) => f.group)).map(([group, list]) => `<details${query ? " open" : ""}><summary>${esc(group)} <small>${list.length}</small></summary><ul>${list.map((f) => `<li><button type="button" class="link" data-insert="${f.name}(">${f.name}</button> ${esc(f.help)}<br><code>${esc(f.signature)}</code></li>`).join("")}</ul></details>`).join("") || `<p class="muted">No function matches.</p>`;
};

export default function sandbox(el) {
  const saved = getState().sandbox;
  el.innerHTML = `<h1>DAX sandbox</h1><p class="lead">Write measures and columns, run them, and click a number to see where it comes from.</p>
    <div class="split wide"><section class="main"></section><aside><h2>Fields</h2><div class="field-list"></div><h2>Functions</h2><input type="search" placeholder="Search ${Object.keys(FUNCTIONS).length} functions" aria-label="Search the functions"><div class="function-list">${functionsHtml("")}</div></aside></div>`;
  const cell = daxCell(el.querySelector(".main"), { code: saved?.code || EXAMPLE, by: saved?.by ?? "Date[Quarter]", filter: saved?.filter ?? "Date[Year]:2026", visual: saved?.visual || "matrix", base: BASE, controls: true, auto: true, onInput: keep });
  function keep({ code, by, filter, visual }) { update((s) => { s.sandbox = { code, by, filter, visual, at: Date.now() }; }); }
  cell.extra.innerHTML = `<button type="button" class="link" data-action="example">Load the example</button>`;
  const insert = (text) => cell.editor.insert(text);
  fieldList(el.querySelector(".field-list"), build(getModel(), "", BASE).engine, insert);
  on(el, "click", ".function-list [data-insert]", (b) => insert(b.dataset.insert));
  on(el, "input", "[type=search]", (input) => { el.querySelector(".function-list").innerHTML = functionsHtml(input.value.trim()); });
  on(el, "click", '[data-action="example"]', () => { cell.editor.set(EXAMPLE); cell.run(); });
  return "DAX sandbox";
}
