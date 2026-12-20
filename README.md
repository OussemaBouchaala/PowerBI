# Power BI Academy

A private, hands-on course for learning Power BI, from the first report to DAX, modeling and row-level security.
Everything runs on one realistic dataset (Velo Tunis, a bike shop with stores in five Tunisian cities), and the
DAX you write runs in a real engine inside the browser, so every example and lab gives live results.

## What is inside

- **6 tracks, 20 lessons** mapped to the PL-300 exam areas: get started, prepare data with Power Query, model the
  data, calculate with DAX, visualize and analyze, deploy and secure.
- **Lessons in small parts.** Each part has to be read and its check answered before the next opens. Parts mix
  explanations, analogies, "predict first" questions, live DAX blocks (press Run), key ideas, common mistakes,
  flashcards and an "explain it" exercise.
- **24 labs**, each showing a worked example first ("See it work first"), then the task ("Now your turn"):
  - Power Query labs: build the applied steps yourself, see the table change after every step, read the M code.
  - Modeling labs: draw the relationships of a star schema and mark the date table.
  - DAX labs: write columns and measures; the checker compares them with a reference in every filter context.
  - Visual labs: pick the visual, axis and value that answer a business question.
- **An exam per track** (10 random questions, 80% to pass), a **DAX sandbox**, **spaced-repetition review** of the
  flashcards, XP, levels, streaks and badges.
- **A roadmap** of every lesson, lab and exam in order, with progress and the next step.
- **AI tutor** on a free Google Gemini or Groq model, for questions, feedback on your explanations and lab hints.
  Open **AI settings**, paste a free key ([Gemini](https://aistudio.google.com/apikey), [Groq](https://console.groq.com/keys)),
  load the models and pick one. The key stays in your browser and is passed to the provider only through this site.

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
npm test                     # DAX engine, Power Query, lab checkers, content and API tests
```

`scripts/dev.mjs` mimics Vercel: it runs `middleware.js`, the `api/*` functions and serves `public/`.

## How it is built

- `public/` is a static single-page app in plain ES modules (no build step).
  - `js/dax.js`: DAX engine (filter and row context, context transition, CALCULATE with filter modifiers,
    relationships, iterators, time intelligence).
  - `js/pq.js`: Power Query step engine that also writes the M code.
  - `js/checks.js`: lab checkers; `js/curriculum.js`: tracks, labs and badges; `content/`: lessons and lab briefs
    in Markdown with `:::` blocks.
- `middleware.js` protects every page and API behind the signed session cookie set by `api/login.js`.
- `api/progress.js` reads and writes the gist; `api/ask.js` and `api/models.js` call Gemini or Groq (`lib/ai.js`, fixed hosts only).
