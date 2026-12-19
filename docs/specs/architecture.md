# Spec: architecture

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. The stack is in `docs/TECH_STACK.md`.

## Decisions

9. **"One command" on a new computer.** The first run also needs `npm install`, and Node and uv need to be installed already. *Decision:* `docs/STATUS.md` lists the two prerequisites, then `npm install` once, then `npm run dev` every time. `npm run dev` runs the backend through `uv run`, which installs the Python packages by itself.

## Build

- **Backend** (`backend/`): FastAPI under `/api` on port 8000. SQLAlchemy Core table definitions, with no raw SQL, and a SQLite file in `data/accountable.db`, which git ignores. The path can be changed with the `ACCOUNTABLE_DB` environment variable, which the tests use. Foreign keys are switched on, and the delete rules ([shared.md](shared.md#deleting) and the Deleting part of each record's area file) are also written out in the service code, inside a transaction. The tables and the sample data are created when the database file doesn't exist yet. Request and response bodies are Pydantic models, and bad input returns 422 with a message per field.
- **Frontend** (`frontend/`): React, TypeScript and Vite on port 5173, with `/api` proxied to the backend.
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

Styling uses CSS modules with the brand tokens as CSS variables, all defined in `frontend/src/styles/tokens.css`: once for light mode, and again for dark mode under `data-theme="dark"` on the `<html>` element. No other file holds a color value. Charts read the same variables, and the date picker's own styles are restyled from them. A small script in `index.html` reads the saved mode from local storage and sets `data-theme` before the page is drawn ([concern 14](visual-design.md#decisions)). Dark mode adds no dependencies.

- **Commands** (root `package.json`):
  - `npm run dev` starts both servers.
  - `npm run seed` deletes the database and fills it with new sample data. If the app is running, refresh the browser afterwards.
  - `npm test` runs every suite in turn, even after one fails (the frontend typecheck, Vitest, pytest and Playwright), prints a PASS/FAIL summary and fails if any suite failed. `npm run test:unit`, `npm run test:api` and `npm run test:e2e` run one suite.
  - `npm run check` runs every check in turn, even after one fails, prints a PASS/FAIL summary and fails if any failed: Prettier and ESLint (recommended TypeScript, React Hooks and accessibility rules) for the frontend and the end-to-end tests, ruff format and ruff check for the backend, a cyclomatic complexity of at most 15 per function (ESLint's `complexity`, ruff's C901), tsc and ty for types, gitleaks over the files (allowing only the git-ignored `.env`) and over the history of every branch, then the suites of `npm test`. Vitest and pytest each fail below 80% coverage of lines, statements, functions and branches. `npm run check:quick` leaves out the end-to-end tests. `npm run format` fixes the formatting with Prettier and ruff format.
  - A pre-commit hook (lefthook, installed by `npm install`) formats the staged files, then runs lint, types and gitleaks on them, without the tests.
  - GitHub Actions (`.github/workflows/ci.yml`) runs one job, `check`, on every push to any branch: gitleaks over the files and every branch's history first, then `npm run check` with the runner's Google Chrome. When it fails, it uploads the Playwright HTML report. It uses no secrets.

## API

Each area file lists its own endpoints: [organizations.md](organizations.md#api) (with `GET /api/industries`), [contacts.md](contacts.md#api), [deals.md](deals.md#api), [pipeline.md](pipeline.md#api) (the move), [activities.md](activities.md#api) and [dashboard.md](dashboard.md#api).

Dates travel as ISO 8601 (`2026-12-13`), and the frontend formats them for display.
