// Power BI Academy: starts the app, shows the page of the address, keeps the header up to date.
// Plain ES modules, no build step. Each view fills an element and returns its title; clicks go through data-action.

import { esc } from "./render.js";
import { icon, on, tooltips } from "./ui.js";
import { dueCards } from "./course.js";
import { getState, onChange, session, startSync, sync } from "./store.js";
import { openAiSettings, openTutor } from "./tutor.js";
import home from "./views/home.js";
import lesson from "./views/lesson.js";
import lab from "./views/lab.js";
import exam from "./views/exam.js";
import review from "./views/review.js";
import sandbox from "./views/sandbox.js";
import progress from "./views/progress.js";

const VIEWS = { "": home, roadmap: home, track: home, lesson, lab, exam, review, sandbox, progress };
const NAV = [["roadmap", "Roadmap"], ["sandbox", "Sandbox"], ["review", "Review"], ["progress", "Progress"]];
const app = document.getElementById("app");

async function route() {
  const [, name = "", id] = location.hash.split("/"), page = document.createElement("div"); // a new element per page, so listeners never pile up
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  const current = NAV.some(([n]) => n === name) ? name : "roadmap";
  document.querySelectorAll("nav [data-nav]").forEach((a) => (a.dataset.nav === current ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  page.className = `page-${name || "roadmap"}`;
  let title = null;
  app.setAttribute("aria-busy", "true");
  app.replaceChildren(page);
  try {
    title = Object.hasOwn(VIEWS, name) ? await VIEWS[name](page, id) : null;
    if (!title) page.innerHTML = `<h1>This page does not exist</h1><p><a href="#/">Back to the roadmap</a></p>`;
  } catch (e) {
    console.error(e);
    page.innerHTML = `<h1>This page did not load</h1><p class="error">${esc(e.message)}</p><p class="row"><button type="button" class="btn primary" data-action="reload">Try again</button><a href="#/">Back to the roadmap</a></p>`;
  }
  if (!page.isConnected) return; // another page was opened meanwhile
  app.removeAttribute("aria-busy");
  document.title = `${title || "Not found"} · Power BI Academy`;
  if (name !== "track") scrollTo(0, 0);
  if (!page.contains(document.activeElement)) { const h1 = page.querySelector("h1"); h1?.setAttribute("tabindex", "-1"); h1?.focus({ preventScroll: true }); }
}

function header(state) {
  const due = dueCards(state).length;
  document.querySelectorAll(".due").forEach((el) => { el.textContent = due || ""; el.hidden = !due; el.title = `${due} cards to review`; });
  document.getElementById("unsynced").hidden = sync.mode !== "error";
}

document.getElementById("nav").innerHTML = NAV.map(([id, label]) => `<a href="#/${id === "roadmap" ? "" : id}" data-nav="${id}">${icon(id)}<span>${label}</span>${id === "review" ? `<b class="due" hidden></b>` : ""}</a>`).join("");
document.querySelectorAll("[data-icon]").forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
on(document, "click", '[data-action="tutor"]', openTutor);
on(document, "click", '[data-action="ai-settings"]', openAiSettings);
on(document, "click", '[data-action="reload"]', route);
addEventListener("hashchange", route);
onChange(header);
tooltips();

try {
  const r = await fetch("/api/me");
  if (r.status === 401) location.href = `/login.html${location.hash}`;
  if (r.ok) session.me = await r.json();
} catch { /* offline: everything but the tutor and the sync still works */ }
header(getState());
await route();
startSync();
