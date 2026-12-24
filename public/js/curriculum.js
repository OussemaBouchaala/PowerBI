// The course map. Lesson texts live in /content/lessons/<id>.md. Ids never change: saved progress uses them.

import { LABS } from "./labs.js";

const track = (id, title, exam, summary, lessons) => ({ id, title, exam, summary, lessons: lessons.map(([id, title, minutes]) => ({ id, title, minutes })) });

export const TRACKS = [
  track("start", "Get started", "", "What Power BI is for and how a report works.", [
    ["l01-what-is-power-bi", "What Power BI is for", 15],
    ["l02-reading-a-report", "Reading a report: visuals, filters, totals", 20],
  ]),
  track("prepare", "Prepare data with Power Query", "Prepare the data", "Connect, profile, clean, shape and combine data, and read the M code behind each click.", [
    ["l03-power-query-steps", "Power Query and applied steps", 20],
    ["l04-clean-types-text", "Clean: types, text and errors", 25],
    ["l05-shape-unpivot-group", "Shape: unpivot and group by", 25],
    ["l06-combine-merge-append", "Combine: append and merge", 25],
    ["l21-storage-modes", "Connect: storage modes, parameters and sources", 25],
  ]),
  track("model", "Model the data", "Model the data", "Star schemas, relationships and a proper date table: the part that makes DAX easy.", [
    ["l07-star-schema", "Star schema: facts and dimensions", 20],
    ["l08-relationships", "Relationships: cardinality and filter direction", 25],
    ["l09-date-table", "A proper date table", 20],
    ["l22-two-facts-dates", "Two fact tables and two dates", 20],
  ]),
  track("dax", "Calculate with DAX", "Model the data", "Measures, filter context, CALCULATE and time intelligence, computed live as you type.", [
    ["l10-columns-vs-measures", "Calculated columns vs measures", 25],
    ["l11-aggregations-iterators", "Aggregations and iterators", 25],
    ["l12-filter-context-calculate", "Filter context and CALCULATE", 30],
    ["l13-context-transition", "Row context and context transition", 30],
    ["l14-time-intelligence", "Time intelligence", 25],
    ["l15-clean-dax", "Clean DAX: VAR, DIVIDE, SWITCH, RANKX", 25],
    ["l23-special-measures", "Stock, second dates and statistics", 25],
    ["l24-fast-models", "Fast models and calculation groups", 25],
  ]),
  track("visualize", "Visualize and analyze", "Visualize and analyze the data", "Pick the right visual, wire up slicers and drill, find patterns, and design for every reader.", [
    ["l16-choosing-visuals", "Choosing the right visual", 20],
    ["l17-interactions-drill", "Slicers, filters, drill and interactions", 25],
    ["l25-visual-calculations", "Visual calculations", 20],
    ["l26-find-patterns", "Find patterns: groups, forecasts and AI visuals", 25],
    ["l18-design-accessibility", "Report design, accessibility and analysis features", 20],
  ]),
  track("manage", "Deploy, share and secure", "Manage and secure Power BI", "Workspaces, apps, refresh, access and row-level security in the Power BI service.", [
    ["l19-publish-share-refresh", "Publish, share and refresh", 25],
    ["l27-dashboards-access", "Dashboards, alerts and access to items", 20],
    ["l20-rls-governance", "Row-level security and governance", 25],
  ]),
];

export const LESSONS = TRACKS.flatMap((t) => t.lessons.map((l) => ({ ...l, track: t.id })));

const step = (kind, trackId, x) => ({ kind, id: x.id, title: x.title, minutes: x.minutes, track: trackId, href: `#/${kind}/${x.id}` });
/** Every lesson, its labs and each track's exam, in the order to follow. */
export const COURSE = TRACKS.flatMap((t) => [
  ...t.lessons.flatMap((l) => [step("lesson", t.id, l), ...LABS.filter((lab) => lab.after === l.id).map((lab) => step("lab", t.id, lab))]),
  step("exam", t.id, { id: t.id, title: `${t.title}: exam`, minutes: 15 }),
]);
export const labsOf = (lessonId) => COURSE.filter((s) => s.kind === "lab" && LABS.find((l) => l.id === s.id).after === lessonId);

/** The mock exam follows the weights of the real PL-300; 80% passes here, the real one asks for 700 out of 1000. */
export const MOCK = { id: "pl300", title: "PL-300 mock exam", minutes: 60, draw: { prepare: 11, model: 5, dax: 6, visualize: 11, manage: 7 } };

/** [id, title, how to earn it, test(stats)] */
export const BADGES = [
  ["first-lesson", "First lesson", "Finish a lesson", (s) => s.lessons >= 1],
  ["first-lab", "First lab", "Pass a lab", (s) => s.labs.length >= 1],
  ["query-cleaner", "Power Query cleaner", "Pass 4 Power Query labs", (s) => s.kind("pq") >= 4],
  ["modeler", "Star modeler", "Pass 2 modeling labs", (s) => s.kind("model") + (s.has("m2-fact-or-dimension") ? 1 : 0) >= 2],
  ["calculate", "CALCULATE whisperer", "Pass 8 DAX labs", (s) => s.kind("dax") >= 8],
  ["time-traveller", "Time traveller", "Pass both year labs", (s) => s.has("d10-ytd") && s.has("d11-yoy")],
  ["storyteller", "Storyteller", "Pass 3 visual labs", (s) => s.kind("visual") >= 3],
  ["streak-3", "3-day streak", "Learn 3 days in a row", (s) => s.bestStreak >= 3],
  ["streak-7", "7-day streak", "Learn 7 days in a row", (s) => s.bestStreak >= 7],
  ["reviewer", "50 card reviews", "Review 50 flashcards", (s) => s.reviews >= 50],
  ["exam-ready", "Every track exam", "Pass the exam of each track", (s) => TRACKS.every((t) => s.exams[t.id]?.passed)],
  ["pl300", "Mock exam", "Pass the PL-300 mock exam", (s) => s.exams[MOCK.id]?.passed],
];
