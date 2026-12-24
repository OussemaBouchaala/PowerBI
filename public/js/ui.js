// Small interface helpers: events, icons, messages, popups and tooltips.

import { esc } from "./render.js";

const PATHS = {
  lesson: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 21H20",
  lab: "M9 3h6M10 3v6L4.6 18.2A1.9 1.9 0 0 0 6.3 21h11.4a1.9 1.9 0 0 0 1.7-2.8L14 9V3M7.5 15h9",
  exam: "M5 21V4m0 1c5-3 9 3 14 0v9c-5 3-9-3-14 0",
  check: "M5 12.5l4.5 4.5L19 7.5", close: "M6 6l12 12M18 6L6 18", play: "M7 4.5v15l12-7.5z", back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", flag: "M6 21V4h11l-2 4 2 4H6",
  roadmap: "M6 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM18 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8 6h7a3.5 3.5 0 0 1 0 7H9a3.5 3.5 0 0 0 0 7h7",
  sandbox: "M4 5h16v14H4zM8 10l2.5 2L8 14M13 15h3", review: "M4 7h12v13H4zM8 7V4h12v13h-4", progress: "M5 20v-6M12 20V9M19 20V4",
  tutor: "M4 5h16v11H11l-5 4v-4H4z", gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2",
  eye: "M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;

/** Handles an event for every present and future `selector` inside root. */
export const on = (root, type, selector, fn) => root.addEventListener(type, (e) => { const el = e.target.closest?.(selector); if (el && root.contains(el)) fn(el, e); });

/** Shows the current page again. */
export const refresh = () => dispatchEvent(new HashChangeEvent("hashchange"));

/** The options of a <select>: values, or [value, label] pairs. */
export const options = (list, chosen) => list.map((o) => (Array.isArray(o) ? o : [o, o])).map(([v, label]) => `<option value="${esc(v)}"${String(v) === String(chosen ?? "") ? " selected" : ""}>${esc(label)}</option>`).join("");
/** A password-like field with a button to see what was typed. */
export const secret = (attributes, name) => `<span class="secret"><input type="password" autocapitalize="none" autocorrect="off" spellcheck="false" ${attributes}><button type="button" class="quiet" data-action="see" aria-pressed="false" aria-label="Show the ${name}">${icon("eye")}</button></span>`;
export const wireSecret = (root) => on(root, "click", '[data-action="see"]', (btn) => {
  const input = btn.previousElementSibling, show = input.type === "password";
  input.type = show ? "text" : "password";
  btn.setAttribute("aria-pressed", String(show));
  btn.setAttribute("aria-label", btn.getAttribute("aria-label").replace(/^\w+/, show ? "Hide" : "Show"));
});

let note, timer;
export function toast(text) {
  if (!note) { note = document.createElement("p"); note.className = "toast"; note.setAttribute("role", "status"); document.body.append(note); }
  note.textContent = text;
  note.classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => note.classList.remove("show"), 2500);
}

/** A small window. Escape, its close button and a click outside all close it, and the focus goes back where it was. */
export function popup(title, body, className = "") {
  const opener = document.activeElement, box = document.createElement("dialog");
  box.className = `popup ${className}`;
  box.setAttribute("aria-label", title);
  box.innerHTML = `<header><h2>${esc(title)}</h2><button type="button" class="quiet" data-action="close" aria-label="Close">${icon("close")}</button></header>${body}`;
  const outside = (e) => { const r = box.getBoundingClientRect(); return e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
  let pressed = false; // a text selection that ends outside is not a click outside
  box.addEventListener("pointerdown", (e) => { pressed = outside(e); });
  box.addEventListener("click", (e) => { if ((pressed && outside(e)) || e.target.closest('[data-action="close"]')) box.close(); });
  box.addEventListener("close", () => { box.remove(); if (opener?.isConnected) opener.focus(); });
  document.body.append(box);
  box.showModal();
  return box;
}
/** Asks before something that cannot be undone. Resolves to true or false. */
export const confirmed = (title, text, yes) => new Promise((done) => {
  const box = popup(title, `<p>${esc(text)}</p><p class="row"><button type="button" class="btn primary" data-action="yes">${esc(yes)}</button><button type="button" class="btn" data-action="close">Cancel</button></p>`, "small");
  let answer = false;
  on(box, "click", '[data-action="yes"]', () => { answer = true; box.close(); });
  box.addEventListener("close", () => done(answer));
});

/** Shows "value|label" of [data-tip] elements next to the pointer or the focus. */
export function tooltips() {
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.append(document.createElement("b"), document.createElement("span"));
  document.body.append(tip);
  const show = (e) => {
    const el = e.target.closest?.("[data-tip]");
    tip.classList.toggle("show", Boolean(el));
    if (!el) return;
    const [value, label] = el.dataset.tip.split("|"), r = el.getBoundingClientRect();
    tip.children[0].textContent = value;
    tip.children[1].textContent = label || "";
    const x = e.clientX ?? r.x + r.width / 2, y = e.clientY ?? r.y;
    tip.style.left = `${Math.min(Math.max(8, x + 12), innerWidth - tip.offsetWidth - 8)}px`;
    tip.style.top = `${Math.max(8, y - tip.offsetHeight - 12)}px`;
  };
  for (const type of ["pointermove", "focusin"]) document.addEventListener(type, show);
  document.addEventListener("scroll", () => tip.classList.remove("show"), true);
}
