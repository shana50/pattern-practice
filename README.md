# Pattern Practice

A local coding interview tracker that turns your attempt history into a three-problem practice session. Built with React, TypeScript, FastAPI, and SQLite.

## Run locally

Use Python 3.10+ and Node.js 22+.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app:app --reload
```

In a second terminal, from the same directory:

```sh
npm install
npm run dev
```

Open http://localhost:5173. The development server proxies API requests to FastAPI on port 8000. For a single-server build, run `npm run build` and start or restart FastAPI, then open http://localhost:8000.

## How recommendations work

- Review intervals are 1 day after getting stuck, 2 days after using a hint, and 7 days after solving solo. The latest attempt sets the next review date.
- The queue includes the oldest due review when available and prioritizes new problems from patterns with lower solo solve rates.
- The remaining slots go to other due reviews, unseen catalog problems, then early reviews.
- Selecting a recommended problem fills in the log form. After saving a repeat attempt, the tracker shows the most recent earlier note from a hinted or stuck attempt.

The app starts with a built-in catalog and an empty history. Attempts are saved locally in `practice.sqlite3`. Set `PRACTICE_DB` to use a different database path. This version is a single-user local app.

## Put it on GitHub

Create an empty repository on GitHub, then run these commands from the extracted project directory. Replace the example remote URL with yours.

```sh
git init -b main
git add .
git commit -m "Build coding interview practice tracker"
git remote add origin https://github.com/YOUR-USERNAME/pattern-practice.git
git push -u origin main
```

Possible follow-up issues include editing attempts, adding problem links, and exporting history.
