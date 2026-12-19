# Status

## Run it

You need these installed first:

- [Node.js](https://nodejs.org) 24 or later
- [uv](https://docs.astral.sh/uv/getting-started/installation/), which brings its own Python
- [gitleaks](https://github.com/gitleaks/gitleaks#installing), for `npm run check` and the pre-commit hook (`brew install gitleaks` on a Mac, `winget install -e --id Gitleaks.Gitleaks` on Windows)

Then, in this folder:

| Command | What it does |
|---|---|
| `npm install` | Once, after cloning. It also installs the pre-commit hook |
| `npm run dev` | Starts the app with a local database and a stand-in for sign-in. Open http://localhost:5173 and sign in as `dana@accountable.example` or `sam@accountable.example`, password `accountable` |
| `npm run seed` | Resets the local data to the sample data. If the app is running, refresh the browser afterwards |
| `npm run build`, then `npm start` | Runs the built app at http://localhost:8000 against Supabase, as Render does. Needs the three settings in `.env` (see `.env.example`) |
| `npm run seed -- --supabase` | Deletes every record in Supabase and loads the sample data, after you type `yes` |
| `npm test` | Runs every suite even if one fails (typecheck, Vitest, pytest, Playwright in your installed Google Chrome), prints a PASS/FAIL summary and fails if any suite failed |
| `npm run check` | Runs every check: formatting, lint, complexity, types, secrets, then `npm test` with 80% unit coverage. Do this before calling work done |
| `npm run check:quick` | The same without the end-to-end tests |
| `npm run format` | Fixes the formatting of the frontend and the backend |

Locally the data lives in `data/accountable.db`. The tests use databases of their own, so they never touch it, and never reach Supabase. The team's data is in Supabase, and the app runs on Render (`render.yaml`).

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
- Harness, repo as memory: `docs/intent.md` and `docs/plan.md` moved to `docs/changes/mvp/`. `docs/spec.md` now describes the whole product as it stands, with the problem statement and the scope it used to take from the intent. Its section and concern numbers are unchanged, since code comments cite them. `AGENTS.md` says to read the spec first and only the current branch's folder in `docs/changes/`, and `docs/REVIEW.md` flags code the spec doesn't describe. Earlier entries refer to the old paths.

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

## Review against `docs/REVIEW.md` (14.12.2026)

Found in the review of the `mvp` branch against `main`:

1. **Important:** changing an open deal's stage to another open stage in the form gave a deal with no close date a made-up one a month ahead, and the server saved it. The board leaves the date empty, so the form and the board applied the rules differently (spec section 3).
2. A close date typed when creating a deal in Won or Lost was silently replaced by today.
3. Security: websites with any scheme containing `://` (such as `javascript://`) were stored and rendered as links. React 19 blocks `javascript:` links, so it couldn't be exploited, but the server didn't check.
4. The typed-close-date rule above wasn't in `docs/spec.md`.
5. Clicking beside a slide-over form closed it and threw away what was typed. The spec only names Cancel and Esc.
6. The build was committed as one `Build: the MVP` commit, not one commit per phase as the plan asks.

What was done:

1. Fixed: the form keeps the stored close date (or none) between open stages. Vitest covers both cases.
2. Fixed: a new deal in Won or Lost keeps a typed close date and gets today only when none is given. pytest covers it.
3. Fixed: the server refuses websites that aren't http or https, with a message under the field. pytest covers it.
4. Fixed: `docs/spec.md` concerns 3 and 4 and rule 3 now state the close-date rules.
5. Fixed: only Cancel, Close and Esc close a slide-over form.
6. Kept as it is: splitting the commit would mean rewriting history. Later work commits per piece of work.

After the fixes, `npm test` passes: 146 pytest, 39 Vitest and 37 Playwright tests.

## Second review against `docs/REVIEW.md` (14.12.2026)

Found in the second review of the `mvp` branch against `main`, including the uncommitted fixes above:

1. **Important:** in the deal form, changing a field and changing it back didn't bring back the stored value, so saving changed the deal anyway. Switching the organization away and back cleared the main contact without the warning concern 6 asks for. Switching the stage away and back replaced a hand-set probability with the stage's usual one, although the stage didn't change. Found while fixing it: the same happened to a won or lost deal's close date, which became today.
2. The delete dialogs stayed on "Checking what's linked…" for good, with the delete button turned off and no message, when the delete preview couldn't be loaded.
3. Nit: the 500-character limit on a website was checked before `https://` was added, so 508 characters could be stored.

What was done:

1. Fixed: going back to the stage the deal form opened with brings back its stored probability and close date. A main contact cleared by a change of organization comes back when the organization fits them again, unless "No main contact" was chosen by hand. Vitest covers each case.
2. Fixed: the delete dialogs say when they couldn't check what's linked, and deleting stays off. Vitest covers it.
3. Fixed: the website limit is checked again after `https://` is added. pytest covers it.

After the fixes, `npm test` passes: 147 pytest, 46 Vitest and 37 Playwright tests.

## Third review against `docs/REVIEW.md` (14.12.2026)

Found in the third review of the `mvp` branch against `main`, including the uncommitted fixes above:

1. **Important:** dragging a card to Won sometimes crashed the Pipeline page with "Maximum update depth exceeded" (2 of 5 runs of `pipeline.spec.ts`), so `npm test` failed although this file said it passed. At 1280 px the board is wider than its scroll area, and dnd-kit scrolls it sideways whenever the pointer is in the right fifth of the board, which covers all of Won. The scroll left the pointer between Won and Lost, where the collision check guessed from overlap and moved the card back and forth between the two columns on every render.
2. **Important:** a Won or Lost deal could be saved with no close date, in the form or through `PUT /api/deals/{id}`. The dashboard skips such a deal, so it dropped out of won revenue, the win rate and the charts.
3. `docs/spec.md` was changed during the reviews, although `docs/plan.md` lists it as not changed: concerns 3 and 4 and rule 3 now say a typed close date wins, and a deal created in Won or Lost keeps a typed date. These are product decisions for the spec's owner to confirm.
4. Nit: in the deal form, changing the organization cleared every field error and the message at the top, not just the organization's.
5. Nit: a main contact picked in the deal form and then cleared by a change of organization disappeared without the warning, which only named the stored contact.

What was done:

1. Fixed: a card changes column only when the pointer is inside that column (the whole column now counts, header included), and not again until the layout has settled. Between columns it stays where it was. The board scrolls sideways only when the pointer is within 5% of its edge. A new Playwright test holds a card in the gap between Won and Lost: it failed 5 of 5 runs before the fix and passes after it. The Won drag passed 20 of 20 repeated runs.
2. Fixed: the server refuses a Won or Lost deal with no close date ("Enter the date the deal was won or lost.", nothing of the save is kept), and the form checks it before saving. An open deal with no date that is won still gets today. `docs/spec.md` section 2 and concern 4 say so. pytest and Vitest cover it.
3. Recorded here for the spec's owner to confirm. The code follows the spec as it now stands.
4. Fixed: changing the organization clears only the organization and main contact errors. Vitest covers it.
5. Fixed: the warning names whichever contact the change of organization clears. Vitest covers it.

Found while fixing, not changed:

- `playwright.config.ts` sets a 1440x900 viewport, but the `Desktop Chrome` device preset in the project overrides it with 1280x720, so the end-to-end tests run at 1280 px.
- At 1280 px the pipeline board (six columns of at least 170 px, as in the mockup) doesn't fit and scrolls sideways. Spec section 4 says the layout is built for 1280 to 1920 px and only scrolls sideways below 1280.

After the fixes, `npm test` passes: 150 pytest, 49 Vitest and 38 Playwright tests. The pipeline tests then passed 5 runs in a row (50 of 50).

## Harness: `npm run check` (16.12.2026)

- `npm run check` runs Prettier, ESLint (recommended TypeScript, React Hooks and jsx-a11y rules), ruff format, ruff check, a complexity limit of 15 (ESLint `complexity`, ruff C901), tsc, ty, gitleaks over the files and every branch's history (allowing only the git-ignored `.env`, in `.gitleaks.toml`), then `npm test`. Vitest and pytest fail below 80% coverage. `npm run check:quick` leaves out Playwright; `npm run format` fixes formatting. Both share `scripts/run-steps.mjs` with `npm test`.
- ESLint stays on 9, because eslint-plugin-jsx-a11y doesn't support 10 yet. typescript-eslint can't read TypeScript 7 yet, so the root has TypeScript 6 for ESLint's parser, while `frontend/` keeps TypeScript 7 for tsc. Prettier and ruff use 120 characters a line, as the code was written. Prettier leaves out Markdown, the course folders and the agent's own `.claude/` and `.mcp.json`.
- Fixed what the checks found, without loosening any rule: `DealForm` (complexity 23, main-contact rules now in `deals/mainContact.ts`) and `seed()` (26, same output byte for byte) split into short helpers; the pipeline no longer writes a ref during render; the slide-over and confirm dialog handle Esc, Tab and Ctrl/Cmd+Enter at document level through `ui/modal.ts`, and the menu's keys moved onto its button and menu; inserts return their id through `db.insert_row`; typed text fields in `schemas.py`.
- Also fixed: the funnel told screen readers "1 deals"; dead code in `format.ts`.
- Vitest coverage went from 31% to 98.6% of statements (96.1% branches) with 279 new tests; pytest is at 99%.
- Known, not changed: a `Menu` placed inside a slide-over would now close both on Esc, since the slide-over listens on the whole document first. No menu sits in a form today.

`npm run check` passes: 11 of 11 steps, 328 Vitest, 150 pytest and 38 Playwright tests.

## Harness: hooks (16.12.2026)

- Pre-commit hook (lefthook, `lefthook.yml`, installed by `npm install` through the `prepare` script): formats the staged files with Prettier and ruff format and stages the result, then runs ESLint and ruff check on the staged files, tsc or ty when frontend or backend files are staged, and gitleaks on the staged changes. No tests, so it takes about a second. `git commit --no-verify` skips it.
- Coding agent, in `.claude/settings.json`: a Stop hook (`.claude/hooks/stop-check.mjs`) runs `npm run check:quick` at the end of each turn (about 15 seconds) and on a failure sends the failing steps back once. When the agent stops again, it lets it stop, so it can't loop. A PreToolUse hook (`.claude/hooks/protect-env.mjs`) stops the agent's file tools from writing any file named `.env`, and blocks any shell command that names one, since a command can write a file in too many ways to tell.
- Tested: commits with lint, type and format errors and with a made-up GitHub token were refused, with the staged files formatted and an unstaged change kept; clean staged files passed all seven jobs. The Stop hook was given a clean tree (passes), planted errors (blocks, naming the five failing steps) and a repeat stop (lets go at once). The `.env` hook refused a real Write and real shell commands, and gave the expected answer for 11 made-up tool calls.

## Harness: CI (16.12.2026)

- `.github/workflows/ci.yml` has one job, `check`, on every push to any branch. It installs gitleaks 8.30.1 (checksum checked) and scans the files and every branch's history first, so a leaked secret fails the run straight away. Then it sets up Node 24 and uv (`astral-sh/setup-uv@v10.4.2`, latest uv), runs `npm ci` and `npm run check` with the runner's Google Chrome. On a failure it uploads `playwright-report/` for 14 days. No secrets; read-only token.
- With `CI` set, Playwright also writes an HTML report with traces of failed tests (`playwright.config.ts`). Locally it still prints a list only.
- Tested in a fresh copy of the repo (no `node_modules`, `.venv` or `.env`) with `CI=true`: the gitleaks step, `npm ci` and `npm run check` passed 11 of 11. A made-up token committed and then removed on another branch failed the gitleaks step, and a failing end-to-end test left a report with its trace. Not yet run on GitHub itself: that happens on the first push.

## Harness: improving it (16.12.2026)

- `docs/IMPROVE.md` holds the steps for improving the harness at Deploy, after the review fixes and before the merge. AGENTS.md points to it.

## Dark mode (16.12.2026)

- A sun and moon switch under the date panel in the sidebar ("Dark mode", `role="switch"`) changes mode on every page. The choice is kept in local storage under `accountable-mode`; an inline script in `index.html` applies it, with `color-scheme`, before the page is drawn. Light mode stays the default. `frontend/src/theme.ts` reads, saves and applies the mode.
- Every color is now a token in `tokens.css`, with a `:root[data-theme="dark"]` block that defines the same color tokens. New tokens cover what used to be written in place: white on fills, the inverse surface of toasts and tooltips, the backdrops, the pipeline's column tints, pills and buttons, button hover shades, the soft greys, the timeline icon tints, the select chevron, the contact status badges and the shadows. The charts use `var(--token)` in their Recharts and SVG props, which Chrome resolves, so no hook was needed.
- The date picker's own states (hover, selected, keyboard-selected, disabled, outside the month, the time list) are restyled from tokens. The library's hover rules used to win over ours, so hovering a day showed its grey `#F0F0F0` and hovering the selected day its blue. They now show the brand's soft fill and Sea Green. Those two hover states are the only intended light-mode change besides the switch.
- The probability bar on Won cards uses Sea Green in both modes (same value as before in light mode), because the dark Won fill is too deep to see as a thin bar on black.
- Tests: `tokens.test.ts` fails if any file under `frontend/src` other than `tokens.css` holds a color value, if the two modes define different color tokens, or if a text and background pair drops below 4.5:1 in either mode. `theme.test.ts`, `ModeSwitch.test.tsx` and the sidebar test cover the switch; `e2e/mode.spec.ts` covers light by default, dark on every section, the form panel and confirm dialog, the chart axis color, the reload, the inline script on its own (with the app's JavaScript blocked), back to light, and the keyboard.
- Light mode was checked against screenshots taken before the change (every address and record page, the deal form, the date picker, a confirm dialog and a chart tooltip, at 1440x900 with zero tolerance). After the token migration there was no pixel difference. With the switch added, only the bottom of the sidebar changes, plus antialiasing of one "+" icon on the pipeline (at most 10 of 255 in one channel), which goes away without the switch.
- Known, not changed: Midnight on the light Proposal fill is 4.44:1, just under 4.5:1. It predates dark mode, and light mode isn't meant to change. The contrast test names it as the one light-mode exception.
- Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`. `docs/spec.md`: the Colors table now says light-mode inputs are white, as they already were.

`npm run check` passes: 11 of 11 steps, 456 Vitest (98.6% statements), 150 pytest and 44 Playwright tests.

## Review against `docs/REVIEW.md` (16.12.2026)

Found in the review of the `dark-mode` branch against `main`. Nothing Important.

1. In dark mode the probability bar on New cards is barely visible: `#0E3A49` on its `#10262E` track is about 1.3:1. That is lower than the Won bar, which was changed to Sea Green for being too deep (`DealCard.tsx`).
2. Hovering the keyboard-selected day in the date picker turns it solid Sea Green, so it looks selected. This happens in both modes (`global.css`).
3. Light mode changed in more places than the docs say: on hover, the date picker's month arrows (now Midnight) and time list (`#EEF3F4`) differ from before, as does the keyboard-selected day (finding 2). The intent says light mode is unchanged apart from the switch, `docs/spec.md` says "Light mode is unchanged", and the entry above names only two hover states.
4. The Won bar in Sea Green in both modes is recorded only above, not in `docs/spec.md`.
5. Nits: `theme.test.ts` assumes the app stores one key (`localStorage.key(0)`), and `ModeSwitch.test.tsx` checks the tooltip's `data-tip` attribute.

Fixes: not made yet.

## Harness: improve after dark mode (16.12.2026)

Run before the review fixes above. Nothing records what the person corrected or what the checks caught during the build: the branch has one `Build: dark mode` commit, and the entry above lists only the final result.

- Happened twice, so corrected: a decision made during the build was written in `docs/STATUS.md` but not in `docs/spec.md` (in the MVP, the typed close date rule; here, the Won bar and the date picker's light-mode changes, with the spec saying light mode is unchanged). `AGENTS.md` now says such decisions and departures go into the spec, and not to call something unchanged without checking. `docs/REVIEW.md` has the reviewer check this change's STATUS entry against the spec.
- `docs/IMPROVE.md`: says where to find what went wrong and where earlier rounds are recorded, and adds a step to record the mistakes seen only once.
- Nothing else in the harness was out of date.

Seen once so far, to watch for:

- A fix made in one place but not in others with the same cause (the Won bar fixed, the New bar left).
- Contrast is checked only for text. `tokens.test.ts` doesn't check bars and other shapes against what they sit on (3:1). If this happens again, add a check for it.
- A selector widened to beat a library's specificity also caught a state it wasn't meant for (the keyboard-selected day).
- Tests that check how something is built rather than what it does (`localStorage.key(0)`, `data-tip`).

## Fix: smoke test timing out on CI (16.12.2026)

- On GitHub, `back and refresh work on every address` in `e2e/smoke.spec.ts` ran past Playwright's 30-second limit at its last address, `/no-such-page`. The `net::ERR_ABORTED` was the navigation in progress when the test was stopped, not a broken page. The test made about 40 full page loads against the Vite dev server: 8.8 s on a Mac, slower on a runner.
- It is now one test per address (the five sections, the Customer filter, the not-found page and one record page of each kind), each about 1.3 s locally. Each one opens its address from another page, then checks refresh, back and forward, as before.

`npm run check` passes: 11 of 11 steps, 53 Playwright tests.

## Harness: reviewer and ui-check subagents (19.12.2026)

- `.claude/agents/reviewer.md` (Sonnet): reviews the branch's changes against `docs/REVIEW.md` and reports Important findings and at most five nits. It has Read, Grep, Glob and Bash, and never changes anything.
- `.claude/hooks/reviewer-readonly.mjs`, run only for the reviewer: an allowlist of read-only shell commands (git status, diff, log, show and the like, grep, ls, cat, head and a few more). It blocks every other command, the options that write or run other programs, output to any file but `/dev/null`, command substitution and leading variable assignments.
- `.claude/agents/ui-check.md` (Sonnet): opens each page of the running app with the Playwright MCP server, screenshots it in light and dark mode into `.playwright-mcp/`, checks it against the brand skill and `docs/spec.md`, and reports what is broken or off-brand. It has no Edit, Write or Bash, and doesn't save forms or change data.
- `.claude/hooks/ui-check-filenames.mjs`, run only for ui-check on every Playwright tool: a `filename` must be a bare name (letters, digits, dots, dashes, underscores, no leading dot, no `..`), and the hook rewrites it to an absolute path in `<project>/.playwright-mcp/`. The rewrite is needed because Playwright MCP (0.0.88) resolves a filename it is given against the repo root, not its output folder: the first live run saved five screenshots in the root. Checked with a live ui-check run: `hook-test.png` landed in `.playwright-mcp/`. ui-check's frontmatter also names the `playwright` server under `mcpServers`.

## Harness: spec split by area (19.12.2026)

- `docs/spec.md` is now a short summary (problem, product, scope) with an index. The detail moved, unchanged, into one file per area in `docs/specs/`: `shared.md`, `organizations.md`, `contacts.md`, `deals.md`, `pipeline.md`, `activities.md`, `dashboard.md`, `visual-design.md`, `architecture.md`, `sample-data.md` and `quality.md`. Only headings and cross-references were reworded to point at the new files.
- The concerns keep their numbers, each in the area file it concerns, and stage-change rule 5 keeps its number in `pipeline.md`. `docs/spec.md` maps the old section numbers that code comments cite ("spec section 3", "concern 6") to the new files, so no code comment had to change.
- `AGENTS.md`: read `docs/spec.md` first, then only the area files the change touches, and update every affected area file in the same change. `docs/REVIEW.md`: the spec passes cover the area files, with a pass for keeping them up to date. The reviewer and ui-check subagents read the area files too.
- No code changed.

## Plan: multi-user spec (19.12.2026)

- The spec now describes the product as it will be once `multi-user` is merged: sign-in through Supabase with a local stand-in, who added and last changed each record, search in a new top bar, the user menu with Light, Dark and System, Postgres on Supabase, and Render.
- New area files: `docs/specs/users.md`, `docs/specs/search.md` and `docs/specs/deployment.md`. Changed: `docs/spec.md` (problem, product, index, scope), `shared.md`, `deals.md`, `pipeline.md`, `activities.md`, `dashboard.md`, `visual-design.md`, `architecture.md`, `sample-data.md` and `quality.md`. `organizations.md` and `contacts.md` are unchanged: what they gain comes from `shared.md` and `users.md`.
- New concerns 16 to 24. Concerns 8, 11 and 14 are rewritten for the team, the server's time zone and the System theme. The person confirmed these decisions, including Europe/Berlin as the team's time zone.
- Not built yet at the time. Built below.

## Build: multi-user (19.12.2026)

All three phases of `docs/changes/multi-user/plan.md` are built, with the tests in its Proof section.

- **Phase 1, sign-in and the database:**
  - Settings, Alembic migrations (`0001` the records, `0002` people, who added and changed each record, and row level security on Postgres), the token check on every `/api` route, the local stand-in with Dana and Sam, `GET /api/me`, the sample data loaded only once, and FastAPI serving the built frontend with the Supabase settings in the page.
  - Who added and last changed each record, on the record pages, the timelines and the recent activity.
  - The sign-in screen, the session, the token on every API request, the sign-in gate and the top bar.
  - Every end-to-end test runs signed in as Dana through the stand-in. `signedOut` and `signInAs(page, "sam")` cover the rest.
  - `render.yaml`, `.env.example`, `npm run build` and `npm start`. `docs/TECH_STACK.md` and the ui-check agent are updated. `.github/workflows/ci.yml` needed no change: CI uses the stand-in and no secrets.
- **Phase 2, search:** `GET /api/search`, and the search box with Ctrl/Cmd+K, groups, "and 7 more", the match in semibold and the keyboard.
- **Phase 3, the user menu:** Light, Dark and System, with System worked out before the page is drawn and followed while it changes, and Sign out. The sidebar's dark mode switch is gone. `e2e/mode.spec.ts` became `e2e/theme.spec.ts`.
- **Checks:** `npm run check` passes, all 11 checks: 250 pytest tests (98.8% coverage), 530 Vitest tests (98.7% of statements) and 66 Playwright tests.

### Differences from the plan

- The CRM routes are gathered in `backend/crm/router.py`, not in `backend/crm/__init__.py`, to avoid an import cycle between `backend/people.py` and the `crm` package. The helpers that stamp who added and changed a record are in `backend/people.py`.
- The stand-in's signing key is kept in `local-signing-key.pem` beside the local database. gitleaks allows that file, as the person agreed.
- The wordmark moved out of the sidebar into `ui/Wordmark.tsx`, so the sign-in screen uses it too.
- The app reloads what it shows when its window gets the focus again, so changes made by others appear (TanStack Query's `refetchOnWindowFocus`, which was off).
- With the stand-in, its note replaces the "No account yet?" note on the sign-in screen, and a wrong local password answers 400.
- Search waits for a 150 ms pause in typing. The arrow keys go round from the last result to the first.
- The API tests can run against a local Postgres through `ACCOUNTABLE_TEST_DATABASE_URL`, but that hasn't been tried: Docker wasn't running.

### UI check fixes

The ui-check subagent found five problems. All are fixed, and the spec is updated (`shared.md`, `visual-design.md`, `search.md`, `organizations.md`, `quality.md`):

- Below 1280 px the Deals table hid its Delete buttons. Tables now scroll sideways inside their panel below 1280. Delete's tooltip lines up with the button's right edge, because the hidden, centered tooltip stuck out past the panel and made every table scroll.
- Phone numbers and other JetBrains Mono figures in tables no longer wrap.
- In search results, a contact with no organization says "No organization", as the Contacts table does.
- In dark mode the dropdowns (search results, user menu, row menus, date picker) have a 1 px ring in the line color (`--shadow-dropdown`), so they show against black panels.
- On the organization page, the job titles in the Contacts panel line up: the status column is a fixed width.
- `e2e/layout.spec.ts` covers the table widths and the phone numbers.
- `npm run check` passes, all 11 checks: 250 pytest tests, 531 Vitest tests and 69 Playwright tests.

### Review fixes

The reviewer subagent found two important problems:

- Any token failure answered 401, so a valid user was signed out whenever Supabase's signing keys couldn't be fetched, as when Render wakes and Supabase is slow. Now a failure to fetch the keys answers 503 with "Couldn't check your sign-in. Try again in a moment.", and the browser keeps the session. A token whose key id is still unknown after the keys are fetched again is refused with 401, as before. Covered in `test_auth.py`, `api.test.ts` and `users.md`.
- The Supabase and Postgres paths hadn't been run. They have now, with `npm run build` and `npm start` against the Supabase project:
  - Migration `0002` ran on Postgres. Every table, `alembic_version` included, has row level security on with no policies.
  - The sample data was loaded once (25 organizations, 75 contacts, 60 deals, 202 activities) and not loaded again on the next start.
  - A person signed in through Supabase and was saved in `people`, so the real signing keys (one ES256 key), the pooled connection and Postgres writes work.
  - Without a token, and with a token whose key id isn't Supabase's, every route answers 401. `/api/local-sign-in` doesn't exist, and the API docs are off.
  - Supabase's security advisors report no table without row level security. They list two notices: "RLS enabled, no policy" on every table, which is the decision in concern 22, and leaked password protection switched off in Supabase Auth, which is a dashboard setting.
- `deployment.md` (concern 22) now says a later migration that adds a table must switch row level security on for it, which `test_migrations.py` already enforces.
- `npm run check` passes, all 11 checks.

The reviewer's nits, not fixed:

- `PeopleStore.save` (`backend/people.py`) swallows every `IntegrityError`, not only two inserts racing, and then marks the person as seen.
- The token's issuer isn't checked. The keys come only from this project's Supabase, so it is safe today.
- `update_deal` calls `apply_stage_change` before it returns early on a save that changes nothing.
- Nothing warns when `DATABASE_URL` is Supabase's transaction pooler (port 6543), which can break psycopg's prepared statements.

Found after the review:

- The person noticed `render.yaml` named no region, so Render would have put the service in Oregon, far from the Supabase project in Frankfurt. It now says `region: frankfurt`, and `deployment.md` says so.
- `e2e/layout.spec.ts`, "from 1280 wide every table fits its panel", failed once in six runs of the full suite: the Contacts table scrolled sideways. It passed 15 of 15 runs on its own, so it seems to depend on records earlier tests leave. Fixed in "CI fix" below.

### Still to do

- Set up the Render service from `render.yaml` and enter the three settings in its dashboard.
- Switch on leaked password protection in Supabase Auth, as the security advisors suggest.

## Harness: improve after multi-user (19.12.2026)

What went wrong is in the review fixes, the UI check fixes and "Found after the review" above. Nothing records what the checks caught during the build: the build is one commit, and its entry lists only the result.

- Happened twice, so corrected:
  - A Playwright test that fails some runs was reported as passing (in the MVP, the Won drag, 2 of 5; here, the table layout test, 1 of 6). `AGENTS.md` now says to run each new or changed Playwright test five times and in the full suite, and never to report a flaky one as passing.
  - A path through an outside service was built on before it had ever run there (CI, first run on GitHub after the work was done, where the smoke test timed out; here, Supabase, run only after the review, though the plan put it in phase 1). `AGENTS.md` now says to ask the person at the step that needs them and wait.
  - The build didn't record what the checks caught along the way (after dark mode, and again here). `AGENTS.md` now asks for a line each in `docs/STATUS.md`.
  - A shell command was blocked by the `.env` hook only because text it wrote mentioned `.env` (twice in this round, writing these notes). `AGENTS.md` now says to write such text with the file tools.
- The correction from the dark mode round held: the decisions made during this build are in the spec, and the reviewer found none missing.
- Out of date and removed: the "reviewer and ui-check subagents, then `docs/IMPROVE.md`" item in "Still to do".
- `docs/IMPROVE.md`: begins by checking the last round's "seen once" list and whether its corrections held, and records the reviewer's unfixed nits.

Seen once so far, to watch for:

- A failure to check something treated as a no (any token error answered 401, so an outage signed people out).
- A config file that leaves a setting to the service's default (Render's region).
- A hard-coded list every new item must join (the tables that get row level security). A test guards it.
- In dark mode, a dropdown that relied on its shadow vanished against black panels. Related to the faint New bar after dark mode, but the ui-check subagent caught it, and a contrast check on tokens wouldn't have.

## CI fix: the table layout test (19.12.2026)

CI failed on `e2e/layout.spec.ts`, "from 1280 wide every table fits its panel", the flaky test noted above.

- Cause: a table column is never narrower than its longest word. At 1280 the Contacts table needs 952 of its 960 px with the sample data. The contacts earlier tests make have names from `uniqueName()`, such as "Tester mjc8x1a2b12", and the random part is wider than any word in the sample names, so the Name column grew by 9 to 11 px. Whether that tipped the table over 960 depended on the characters of the timestamp: 1 to 3.5 px over in 4 of 6 full runs, with the brand fonts loaded every time. So the test depended on what earlier tests left, which `AGENTS.md` rules out.
- Fix: the test runs the seed first (`resetSampleData()` in `e2e/fixtures.ts`, which `reset.spec.ts` now uses too) and waits for the fonts before measuring. `layout.spec.ts` and `reset.spec.ts` passed 5 of 5 runs each, the full suite 3 of 3, and `npm run check` passes, all 11 checks.
- Tried and dropped: letting long words break in the name columns (`overflow-wrap: anywhere`). The table then fits a contact called "Bartholomew Featherstonehaughville", but Chrome gives those columns less room, so "Administrator" and "Procurement" broke mid-word in the sample data at 1280. `shared.md` now says that a word too wide for its column still makes a table scroll at 1280.
- Caught along the way: the stop hook's gitleaks check found 168 "secrets" in the git-ignored `test-results/`, the traces of failed tests and of tests still running, which hold the local stand-in's tokens. So `check:quick` fails while the end-to-end tests run beside it, or after a run with failures. A passing run leaves the folder empty.
