// Progress: level, activity, each stage, badges, and what to do with the saved data.

import { esc } from "../render.js";
import { confirmed, icon, on, refresh, toast } from "../ui.js";
import { COURSE, LESSONS, TRACKS } from "../curriculum.js";
import { badges, dayKey, levelOf, progressOf, streaks, totalXp } from "../course.js";
import { api, getState, importProgress, push, reset, startSync, sync } from "../store.js";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** The last weeks as columns of seven days; darker means more XP. */
function activity(state, weeks = 18) {
  const xp = {}, S = 14, length = (weeks - 1) * 7 + ((new Date().getDay() + 6) % 7) + 1; // every column starts on a Monday
  for (const a of Object.values(state.awards)) xp[dayKey(a.at)] = (xp[dayKey(a.at)] || 0) + a.xp;
  const days = Array.from({ length }, (_, i) => dayKey(Date.now(), i + 1 - length));
  return `<svg class="activity" width="${weeks * S}" height="${7 * S}" role="img" aria-label="Days with progress in the last ${weeks} weeks: ${days.filter((d) => xp[d]).length}">${days.map((d, i) => `<rect class="a${xp[d] ? Math.min(4, 1 + Math.floor(xp[d] / 60)) : 0}" x="${Math.floor(i / 7) * S}" y="${(i % 7) * S}" width="${S - 3}" height="${S - 3}" rx="2" data-tip="${xp[d] || 0} XP|${d}"/>`).join("")}</svg>`;
}

export default function progress(el) {
  const state = getState(), xp = totalXp(state), level = levelOf(xp), streak = streaks(state), count = (kind) => progressOf(state, COURSE.filter((s) => s.kind === kind));
  const [lessons, labs, exams] = ["lesson", "lab", "exam"].map(count);
  el.innerHTML = `<h1>Progress</h1><div class="kpis">${[[`Level ${level.level}`, `${level.need - level.into} XP to the next`], [plural(streak.current, "day"), `streak, best ${streak.best}`], [`${lessons.done}/${LESSONS.length}`, "lessons"], [`${labs.done}/${labs.total}`, "labs"], [`${exams.done}/${exams.total}`, "exams passed"]].map(([v, l]) => `<figure class="figure"><b>${v}</b><figcaption>${l}</figcaption></figure>`).join("")}</div>
    <h2>Activity</h2>${activity(state)}<p class="muted small">${xp.toLocaleString("en-US")} XP in total</p>
    <h2>Stages</h2><ul class="areas">${TRACKS.map((t) => { const p = progressOf(state, COURSE.filter((s) => s.track === t.id)), exam = state.exams[t.id]; return `<li><a href="#/track/${t.id}">${esc(t.title)}</a><progress max="${p.total}" value="${p.done}" aria-label="${p.done} of ${p.total} steps"></progress><b>${p.done}/${p.total}</b><small>${exam ? `Exam ${exam.best}%` : "Exam not taken"}</small></li>`; }).join("")}</ul>
    <h2>Badges</h2><ul class="badges">${badges(state).map((b) => `<li class="${b.got ? "got" : ""}">${icon(b.got ? "check" : "flag")}<span><b>${esc(b.title)}</b><small>${b.got ? "Earned" : esc(b.how)}</small></span></li>`).join("")}</ul>
    <h2>Your data</h2><p class="${sync.mode === "error" ? "error" : ""}">${esc(sync.text)}</p>
    <p class="row">${sync.mode === "local" ? "" : `<button type="button" class="btn" data-action="sync">Sync now</button>`}<button type="button" class="btn" data-action="export">Export</button><label class="btn">Import<input type="file" class="sr" accept="application/json,.json"></label><button type="button" class="btn" data-action="logout">Log out</button><button type="button" class="link danger" data-action="reset">Reset progress</button></p>`;
  on(el, "click", '[data-action="sync"]', async (b) => { b.disabled = true; await startSync(); refresh(); toast(sync.text); });
  on(el, "click", '[data-action="export"]', () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
    a.download = `powerbi-academy-progress-${dayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  on(el, "change", "[type=file]", async ({ files }) => {
    try { importProgress(await files[0].text()); refresh(); toast("Imported and combined with your progress."); } catch (e) { toast(`This file could not be imported: ${e.message}`); }
  });
  on(el, "click", '[data-action="reset"]', async () => {
    if (!(await confirmed("Reset all progress?", "Lessons, labs, exams, cards and XP go back to zero on every device. Export first if you may want them back.", "Reset everything"))) return;
    reset();
    toast("Progress reset.");
    location.hash = "#/";
  });
  on(el, "click", '[data-action="logout"]', async () => { await push(); await api("logout", {}); location.href = "/login.html"; });
  return "Progress";
}
