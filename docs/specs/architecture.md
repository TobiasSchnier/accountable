# Spec: architecture

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. The stack is in `docs/TECH_STACK.md`. The ways to run it, the settings, Render and Supabase are in [deployment.md](deployment.md), and sign-in in [users.md](users.md).

## Decisions

9. **"One command" on a new computer.** The first run also needs `npm install`, and Node and uv need to be installed already. *Decision:* `docs/STATUS.md` lists the two prerequisites, then `npm install` once, then `npm run dev` every time. `npm run dev` runs the backend through `uv run`, which installs the Python packages by itself.

## Build

- **Backend** (`backend/`): FastAPI under `/api` on port 8000, or the port Render gives it. SQLAlchemy Core table definitions, with no raw SQL but one exception: the migration that switches on row level security (concern 22) on Postgres, which SQLAlchemy has no construct for. The same code serves both databases: Postgres on Supabase for the built app, through `DATABASE_URL`, and a SQLite file for `npm run dev`, in `data/accountable.db`, which git ignores. The SQLite path can be changed with the `ACCOUNTABLE_DB` environment variable, which the end-to-end tests use. The API tests each get a copy of one migrated SQLite file, or, when `ACCOUNTABLE_TEST_DATABASE_URL` names a local Postgres, run against that instead. It must never be Supabase, and the tests stop if it looks like it. Foreign keys are switched on, and the delete rules ([shared.md](shared.md#deleting) and the Deleting part of each record's area file) are also written out in the service code, inside a transaction. Migrations create and change the tables when the backend starts ([deployment.md](deployment.md#the-database)), and a new local SQLite file is filled with the sample data. Every request's token is checked before anything else ([users.md](users.md#api)). Request and response bodies are Pydantic models, and bad input returns 422 with a message per field. In the built app, the backend also serves the built frontend.
- **Backend layout:** `backend/app.py` builds the app from its settings (`backend/settings.py`). `backend/main.py` is the built app, on Supabase, and `backend/local.py` the one `npm run dev` and the tests run, with the local stand-in. `backend/auth/` checks tokens and holds the stand-in, `backend/people.py` keeps the people and stamps who added and changed each record, `backend/crm/` holds one module per area, gathered in `backend/crm/router.py`, and `backend/migrations/` the migrations.
- **Frontend** (`frontend/`): React, TypeScript and Vite on port 5173 for `npm run dev`, with `/api` proxied to the backend. `npm run build` builds it into static files for the backend to serve. It sends the signed-in person's token with every API request.
- **Libraries:**

| What | Library |
|---|---|
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit |
| Dates | date-fns |
| Date picker | react-datepicker |
| Icons | lucide-react |

Styling uses CSS modules with the brand tokens as CSS variables, all defined in `frontend/src/styles/tokens.css`: once for light mode, and again for dark mode under `data-theme="dark"` on the `<html>` element. No other file holds a color value. Charts read the same variables, and the date picker's own styles are restyled from them. A small script in `index.html` reads the saved theme from local storage, works out System from the device's setting, and sets `data-theme` before the page is drawn ([concern 14](visual-design.md#decisions)). The app then follows the device's setting while System is chosen. Dark mode adds no dependencies.

- **Commands** (root `package.json`):
  - `npm run dev` starts both servers, with the local SQLite file and the local stand-in for sign-in.
  - `npm run build` builds the frontend, and `npm start` runs the built app on port 8000 against Supabase, as Render does ([deployment.md](deployment.md)).
  - `npm run seed` deletes the local SQLite database and fills it with new sample data. If the app is running, refresh the browser afterwards. It never touches Supabase. `npm run seed -- --supabase` deletes every record in Supabase and fills it with the sample data, only after printing what it will do and being answered `yes`.
  - None of the commands but `npm start` and `npm run seed -- --supabase` read `DATABASE_URL` or the Supabase settings.
  - `npm test` runs every suite in turn, even after one fails (the frontend typecheck, Vitest, pytest and Playwright), prints a PASS/FAIL summary and fails if any suite failed. `npm run test:unit`, `npm run test:api` and `npm run test:e2e` run one suite.
  - `npm run check` runs every check in turn, even after one fails, prints a PASS/FAIL summary and fails if any failed: Prettier and ESLint (recommended TypeScript, React Hooks and accessibility rules) for the frontend and the end-to-end tests, ruff format and ruff check for the backend, a cyclomatic complexity of at most 15 per function (ESLint's `complexity`, ruff's C901), tsc and ty for types, gitleaks over the files (allowing only the git-ignored `.env` and the local stand-in's `local-signing-key.pem`) and over the history of every branch, then the suites of `npm test`. Vitest and pytest each fail below 80% coverage of lines, statements, functions and branches. `npm run check:quick` leaves out the end-to-end tests. `npm run format` fixes the formatting with Prettier and ruff format.
  - A pre-commit hook (lefthook, installed by `npm install`) formats the staged files, then runs lint, types and gitleaks on them, without the tests.
  - GitHub Actions (`.github/workflows/ci.yml`) runs one job, `check`, on every push to any branch: gitleaks over the files and every branch's history first, then `npm run check` with the runner's Google Chrome. When it fails, it uploads the Playwright HTML report. It uses no secrets.

## API

Each area file lists its own endpoints: [organizations.md](organizations.md#api) (with `GET /api/industries`), [contacts.md](contacts.md#api), [deals.md](deals.md#api), [pipeline.md](pipeline.md#api) (the move), [activities.md](activities.md#api), [dashboard.md](dashboard.md#api), [search.md](search.md#api) and [users.md](users.md#api) (`GET /api/me`).

Every route needs a signed-in person's token, and answers 401 without one ([users.md](users.md#api)). A record that doesn't exist, or that someone else has deleted, answers 404.

Dates travel as ISO 8601 (`2026-12-13`), and the frontend formats them for display.
