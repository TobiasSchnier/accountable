# Status

## Run it

You need two things installed first:

- [Node.js](https://nodejs.org) 24 or later
- [uv](https://docs.astral.sh/uv/getting-started/installation/), which brings its own Python

Then, in this folder:

| Command | What it does |
|---|---|
| `npm install` | Once, after cloning |
| `npm run dev` | Starts the app. Open http://localhost:5173 |
| `npm run seed` | Resets the data to the sample data. If the app is running, refresh the browser afterwards |
| `npm test` | Runs every suite even if one fails (typecheck, Vitest, pytest, Playwright in your installed Google Chrome), prints a PASS/FAIL summary and fails if any suite failed |

The data lives in `data/accountable.db`. The tests use databases of their own, so they never touch it.

## Progress

- Plan stage: `docs/intent.md` updated with the answers from the intent interview.
- Design stage: `docs/spec.md` written with the requirements and design. The concerns at the top are answered, and amounts are in euros.
- Design stage: mockup 2 "Open ledger" chosen and recorded in `docs/spec.md`. Mockups 1 and 3 removed. Its pipeline cards can be dragged between and within columns.
- Build stage: `docs/plan.md` written, with the files that change, nine phases, risks and the tests that prove it.
- Phase 1 skeleton: npm workspace, uv project, FastAPI health route, Vite React app with the sidebar and five empty sections, Playwright smoke test. `npm test` runs all three suites.
- Phase 2 backend records and rules: SQLite tables, the organization, contact, deal and activity routes with delete previews and one-transaction deletes, the stage rules in `apply_stage_change` shared by editing and moving, card moves, main-contact rules and timelines. 109 pytest tests.
- Phase 3 dashboard figures and sample data: `GET /api/dashboard` with every figure from spec section 4; `npm run seed` refills the tables with the sample data from spec section 7 (dated relative to today, the same every run); a new database is seeded on start-up.
- Phase 4 frontend foundation: `api.ts`, `format.ts` and `rules.ts` with Vitest tests (including a time zone west of UTC), and the shared `ui/` components: sidebar, page header, panel, buttons with labelled icon-only form, badges, field, date field (react-datepicker, `dd.MM.yyyy`), data table (TanStack Table v9), slide-over form, confirm dialog, toasts.
- Phase 5 tables, forms and record pages: Organizations, Contacts (status filter with counts, kept in the address) and Deals tables with search, sort, edit and delete; slide-over forms with field errors; delete dialogs with counts from the delete previews; record pages with linked records and add buttons that fill in the organization. Vitest for the deal form, Playwright for all three screens.
- Phase 6 timelines and activities: timeline on contact and deal pages with a log bar for notes, calls and emails, edit and delete from each entry's menu, follow-ups with a done checkbox that can be undone, overdue follow-ups in dark Raspberry, and stage changes as slim "Moved from ... to ..." lines. A contact's timeline labels deal entries with the deal's name.
- Phase 7 pipeline: six tinted columns with count, value and expected revenue, board totals beside "New deal", cards to the mockup with the main contact, late cards in pale Raspberry. dnd-kit drags between and within columns with a grey placeholder, a 5 px activation distance so a click opens the deal, and keyboard moves (Space to pick up, arrows, Space to drop; Enter opens). Drops show at once through `moveCard.ts`, save in the background, and roll back with an error toast if saving fails. "Add deal" in each column.
- Phase 8 dashboard: the strip of four figures with their visuals, revenue won line chart, funnel (a stage opens the Pipeline), deals won and lost bars, open pipeline by stage, the follow-ups rail with mark done, and the 10 most recent entries. Each chart has a text summary for screen readers and values on hover. End-to-end tests for the dashboard, the extended smoke test (sample data, back and refresh on every address, fonts) and the reset.
- Phase 9 finish and check: the MVP is complete. What was checked is below.
- `npm test` now runs every suite through `scripts/test.mjs` and fails if any fails; stray `.only` markers fail the run. Documented in `AGENTS.md`.
- Second pass against the mockup (Playwright, 1440x900, panel boxes measured in both): KPI figures 30 px at normal line height, panel headings 20 px tall, follow-up tick 18 px so titles fit on one line, slimmer stage badges in Recent activity, revenue line 3 px wide with the mockup's plot margins, won/lost chart 198 px tall, and the pipeline board 100vh - 132px tall like the mockup. Panels now line up within 4 px.

## Checked in phase 9 (14.12.2026)

- **Screens against the mockup:** Dashboard and Pipeline compared with `docs/mockups/2-open-ledger-*.png`. Revenue line made straight-segmented, won/lost axis given one-letter months, follow-ups rail made tall enough for all ten, and the Deals and Pipeline icons changed to the mockup's (Briefcase, Kanban). Every other screen checked by eye.
- **Keyboard:** every screen tabbed through. Every button, link and field has a name, and every stop shows a focus ring. Forms open with focus in the first field and save with Ctrl/Cmd+Enter. Escape closes dialogs and menus and gives focus back. Pipeline cards move with Space and the arrow keys. The decorative chart SVGs were taken out of the tab order.
- **Speed:** a scratch database with 300 organizations, contacts, deals and activities. API responses take under 5 ms. In dev mode, opening a section takes 90–160 ms, search 65–85 ms, sort 85–110 ms and a pipeline drop 70 ms.
- **Tests:** `npm test` from a clean copy (fresh `npm install`, no `.venv`): 141 pytest, 37 Vitest and 37 Playwright tests pass. Then `npm run seed`.
- **End to end in Chrome, as a salesperson:** ticked off a follow-up on the dashboard, added an organization, added a contact and a deal from its page, logged a call, dragged the deal to Proposal, won it from the deal page (contact became a Customer, two stage changes on the timeline), filtered contacts by Customer, sorted deals, opened and cancelled a delete, checked the dashboard, then deleted the organization with its deal. The console stayed clean throughout.

## Differences from the plan

- React Router 8 and TanStack Table v9, the current versions at build time (the plan said React Router 7). Recharts 3 charts use its `responsive` prop, so there are no zero-size warnings.
- `httpx2` instead of `httpx` for the API tests, because Starlette's test client warns about `httpx`. Added `email-validator` for email checks.
- The test web server runs Vite with `--bypass-lock`, so `npm test` works while `npm run dev` is running.
- Toasts let clicks through to whatever is under them and have no close button, so they never block the Save button.
- A typed close date wins over the stage rule when it differs from the stored one, like the typed probability in concern 4.
