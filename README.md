# Power BI Academy

A private, hands-on course for learning Power BI, from the first report to DAX, modeling and row-level security.
Everything runs on one realistic dataset (Velo Tunis, a bike shop with stores in five Tunisian cities), and the
DAX you write runs in a real engine inside the browser, so every example and lab gives live results.

## What is inside

- **A roadmap of 70 steps in 6 stages**, mapped to the PL-300 skills measured as of April 20, 2026: get started,
  prepare data with Power Query, model the data, calculate with DAX, visualize and analyze, deploy and secure.
- **27 lessons** in small parts. A part's check has to be answered before the next part opens. Parts mix
  explanations, live DAX (press Run, then click a number to see why it has that value), a small working report,
  "predict first" questions, common mistakes, flashcards and an "explain it" exercise.
- **37 labs**, each with a worked example, hints, a checker that says what is still wrong, and a solution:
  - Power Query (8): build the applied steps, see the table after every step, read the M code.
  - Modeling (3): draw the relationships of a star schema and mark the date table.
  - DAX (19): write columns and measures; the checker compares them with a reference in several filter contexts.
  - Visuals (4): pick the visual, axis and value that answer a business question.
  - Sharing and security (3): pick the right role and way to share, and write one row-level security rule for everyone.
- **Exams**: 96 questions in 6 stage exams, and a mock exam of 40 weighted like the real one. Every answer is
  explained and links to its lesson.
- **Sandbox** for free DAX, **spaced review** of the flashcards, XP, streaks and badges.
- **AI tutor** on a free Google Gemini or Groq model, for questions, feedback on your explanations and lab hints.
  Open **AI settings**, paste a free key ([Gemini](https://aistudio.google.com/apikey), [Groq](https://console.groq.com/keys)),
  load the models and pick one. The key stays in your browser and passes through this site to the provider only.
  If a model is retired or busy, another free one answers.

## Deploy on Vercel

1. On vercel.com: **Add New → Project**, import this GitHub repository. Keep the defaults: no framework, no build
   command; `vercel.json` already serves `public/` and the `api/` functions.
2. Under **Settings → Environment Variables**, add:

   | Variable | Required | Value |
   |---|---|---|
   | `APP_USERNAME` | yes | the login name |
   | `APP_PASSWORD` | yes | the login password |
   | `SESSION_SECRET` | recommended | a long random string (e.g. `openssl rand -hex 32`) |
   | `GITHUB_TOKEN` | for progress sync | a GitHub token with only the `gist` scope |
   | `GIST_ID` | no | an existing gist id; otherwise one private gist is created on the first save |
   | `GEMINI_API_KEY` / `GROQ_API_KEY` | no | a default free key for the AI tutor, so learners don't need their own |

3. Redeploy so the variables take effect, open the site and sign in.

Without `APP_USERNAME`/`APP_PASSWORD` the login refuses everyone. Credentials live only in Vercel's settings,
never in the code.

### Where progress is saved

Progress is kept in the browser and, when `GITHUB_TOKEN` is set, synced to a **private (secret) GitHub gist**
named `powerbi-academy-progress.json`. The server merges every save with what is stored, so two devices never
erase each other's work. The Progress page can also export and import a JSON backup.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in APP_USERNAME and APP_PASSWORD
npm run dev                  # http://localhost:3000
npm test                     # engines, labs, content, progress, API and security tests
```

`scripts/dev.mjs` mimics Vercel: it runs `middleware.js`, the `api/*` functions and serves `public/`.

## How it is built

`public/` is a single-page app in plain ES modules: no framework, no build step, one dependency on the server.

| Where | What |
|---|---|
| `js/dax/` | the DAX engine: `parse.js`, `values.js` (types, formats), `functions.js` (108 functions), `engine.js` (contexts, relationships, CALCULATE) |
| `js/pq/` | Power Query: `query.js` runs the steps, `m.js` reads and writes M |
| `js/data.js` | the Velo Tunis dataset, generated the same way every time |
| `js/curriculum.js`, `js/labs.js`, `content/` | the course map, the labs, and the lessons, briefs and questions in Markdown with `:::` blocks |
| `js/checks.js` | the lab checkers; the page and the tests use the same ones |
| `js/course.js`, `js/merge.js`, `js/store.js` | progress rules, merging of two devices, saving and syncing |
| `js/views/`, `js/workspaces.js`, `js/cell.js`, `js/viz.js` | the pages, the lab workspaces, the DAX cell, the charts |
| `middleware.js`, `api/`, `lib/` | sign-in with a signed cookie, progress in the gist, calls to Gemini or Groq (fixed hosts only) |

To add a lesson, write `content/lessons/<id>.md` and list it in `js/curriculum.js`. To add a lab, add its brief to
`content/labs/` and its data to `js/labs.js`. `npm test` runs every formula, solves every lab with its own solution
and checks that lessons, labs and questions fit the course map. Never rename an existing id: saved progress uses it.
