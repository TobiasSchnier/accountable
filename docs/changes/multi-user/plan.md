# Plan: sign-in, search and a user menu

How to build `intent.md`. The spec (`docs/spec.md` and the area files) already describes the result. This plan says how to get there, in three phases: sign-in and the database, then search, then the user menu.

## Files that change

The files fall into six parts, and each file belongs to exactly one part, so each part can go to its own agent. Parts depend on each other only through the contracts in phase 1, step 0. The lead (the main session) owns `docs/spec.md`, every file in `docs/specs/`, `docs/STATUS.md` and this plan. At the end of each phase the lead updates them from what each part reports, including anything that differs from the spec, so no two agents edit one spec file.

### Part A: backend platform (settings, database, token check)

- `pyproject.toml`, `uv.lock`: add `alembic`, `psycopg[binary]`, `pyjwt[crypto]` and `python-dotenv` (the case for each is below).
- `backend/settings.py` (new): `local_settings()`, used by `npm run dev` and the tests, ignores `DATABASE_URL` and the Supabase settings even when they're set. `supabase_settings()` reads `.env` without overriding real environment variables, so Render's values win, and refuses to start with a message that names each missing setting.
- `backend/app.py` (new): `create_app(settings)`, which holds what `main.py` holds today plus migrations at start, the token middleware, `/api/me`, the local sign-in route and serving the built frontend.
- `backend/main.py`: shrinks to `app = create_app(supabase_settings())`. This is the built app, for `npm start` and Render, and it never uses the stand-in (concern 19).
- `backend/local.py` (new): `app = create_app(local_settings())`, for `npm run dev` and the end-to-end tests.
- `backend/db.py`: makes a SQLite engine (with the foreign-keys pragma on SQLite only) or a Postgres engine through psycopg (it rewrites `postgresql://` to `postgresql+psycopg://` and turns on `pool_pre_ping`). `create_all()` becomes `migrate()`.
- `backend/migrations/env.py`, `script.py.mako`, `versions/0001_records.py` (today's four tables, exactly as `create_all` makes them) and `versions/0002_people.py` (the `people` table, `created_by` and `updated_by` on the four record tables, the `app_state` table, and row level security on every table on Postgres, concern 22).
- `backend/crm/tables.py`: adds `people` (Supabase user id, email, name, timestamps), `app_state`, and `created_by` and `updated_by` as nullable foreign keys to `people.id`. It drops `onupdate` from `updated_at`, so renumbering cards no longer counts as a change (concern 17). Part B sets `updated_at` itself.
- `backend/auth/__init__.py` (the `CurrentPerson` dependency), `backend/auth/tokens.py` (checks the signature, expiry, `aud` = `authenticated` and the role; Supabase's keys come through `PyJWKClient`, fetched once and cached, concern 18), `backend/auth/middleware.py` (runs on every `/api` path before routing, answers 401 `Sign in to continue.`, and puts the person on `request.state`), `backend/auth/local.py` (Dana and Sam, and `POST /api/local-sign-in`, which exists only in local mode) and `backend/auth/routes.py` (`GET /api/me`).
- `backend/people.py` (new): the display name, the initials, saving the person from the token's claims (written only when something changed, with a cache in memory so most requests don't write), and `person_out()`.
- `backend/web.py` (new): serves `frontend/dist`. Every address outside `/api` gets `index.html` with `<script type="application/json" id="accountable-config">` holding `SUPABASE_URL` and the publishable key.
- `backend/seed.py`: runs the migrations first, and `npm run seed` touches only the local file. With `--supabase` it says what it will do and goes ahead only after `yes`. New: `load_sample_data_once()`, called at start. If there's no marker in `app_state` and there are no records, it loads the sample data and writes the marker in one transaction. A database that already has records only gets the marker (concern 24).
- `backend/tests/conftest.py`: builds the app with `create_app(local_settings(...))` on a temporary file. One migrated template database per session is copied for each test. The default `client` is signed in as Dana. There are also `sam_client`, `anonymous_client` and a Supabase-mode app with signing keys made in the test.
- New tests: `backend/tests/test_settings.py`, `test_auth.py`, `test_people.py`, `test_migrations.py` and `test_web.py`. Updated: `test_seed.py` and `test_health.py`.

### Part B: who added and changed each record

- `backend/crm/schemas.py`: a `Person` model, with `created_by` and `updated_by` on every record row and timeline entry.
- `backend/crm/organizations.py`, `contacts.py`, `deals.py`, `activities.py` and `dashboard.py`: every write takes `CurrentPerson`. An insert sets `created_by`. Every counted change sets `updated_by` and `updated_at`, and that includes the changes rules make: promoting a contact to Customer, clearing a contact's organization and clearing a deal's main contact. A stage-change entry is added by the person who moved the deal, and renumbering sets nothing. Reads join `people` to fill in the names. `updated_by` stays null until a record's first change, and that is how the page knows whether to show Last changed.
- `backend/tests/test_authorship.py` (new).
- `frontend/src/people.ts` (new): the `Person` type, `addedByName()` ("Sample data" when nobody is set) and the "Dana Ortiz · 13.12.2026" line.
- The `queries.ts` files in `organizations/`, `contacts/`, `deals/`, `activities/` and `dashboard/`: the four new fields.
- `frontend/src/organizations/OrganizationPage.tsx`, `contacts/ContactPage.tsx` and `deals/DealPage.tsx`: the Added and Last changed rows.
- `frontend/src/activities/Timeline.tsx` and `dashboard/RecentActivity.tsx`: the name after the date and time.
- Tests: `frontend/src/people.test.ts` (new), plus the existing tests of the files above and their record fixtures.
- `e2e/authorship.spec.ts` (new).

### Part C: sign-in screen, session and app shell (frontend)

- `frontend/package.json`, `package-lock.json`: add `@supabase/supabase-js`.
- `frontend/src/auth/config.ts`: reads `accountable-config` from the page. If it isn't there, as under Vite, the app uses the local stand-in.
- `frontend/src/auth/client.ts`: an `AuthClient` (sign in, sign out, current token, on change) with two implementations. One uses Supabase, with the session kept and refreshed. The local one calls `POST /api/local-sign-in` and keeps the token in local storage.
- `frontend/src/auth/session.tsx`: `AuthProvider` and `useSession()`, which give the status, the person from `/api/me`, `signIn` and `signOut`. Signing out clears the query cache.
- `frontend/src/auth/SignInPage.tsx` and `SignInPage.module.css`.
- `frontend/src/api.ts`: sends `Authorization: Bearer` with every request. A 401 signs the person out in the browser and keeps the address. Requests that get a 401 aren't retried.
- `frontend/src/App.tsx` and `App.module.css`: signed out, every address shows the sign-in screen. Signed in, the layout gains the top bar.
- `frontend/src/ui/TopBar.tsx` and `TopBar.module.css`: the 56 px bar, with `<SearchBox />` on the left and `<UserMenu />` on the right.
- `frontend/src/test-utils.tsx`: `renderWithSession()` and a fake auth client.
- Tests: `auth/config.test.ts`, `auth/client.test.ts`, `auth/session.test.tsx`, `auth/SignInPage.test.tsx`, `ui/TopBar.test.tsx`, `api.test.ts` and `App.test.tsx`.
- `e2e/fixtures.ts`: every test is signed in as Dana by default, with a token from the stand-in put in local storage before the page loads and sent with `page.request`. There are `signedOut` and `signInAs(page, "sam")` helpers. Any request outside the app still fails the test, which proves Supabase is never reached.
- `e2e/signin.spec.ts` (new).

### Part D: search (phase 2)

- `backend/crm/search.py` (new, with its own response models) and `backend/crm/__init__.py`, to register it. It loads the id, the name and the shown columns of every organization, contact and deal (a few hundred rows) and matches in Python with `str.casefold()`. That gives the same results on SQLite and Postgres, `%` and `_` stay plain characters, and no columns are added (concern 21). Names that start with the text come first, then the rest, each alphabetical by the folded name. Each kind returns its first 5 and its total, and each result carries the start and end of the match in the original name, so the right part is bolded even when folding changes the length (ß).
- `backend/tests/test_search.py` (new).
- `frontend/src/search/SearchBox.tsx`, `SearchResults.tsx`, `Search.module.css` and `queries.ts`, with the tests `SearchBox.test.tsx` and `SearchResults.test.tsx`.
- `e2e/search.spec.ts` (new).

### Part E: user menu and theme (phase 3)

- `frontend/src/theme.ts`: `Theme` is `light`, `dark` or `system`. It keeps the key `accountable-mode`. No value, or one it doesn't know, means System, so a saved light or dark choice is kept. It works out System through `matchMedia` and follows it while System is chosen.
- `frontend/index.html`: the inline script works out System too, before the page is drawn.
- `frontend/src/main.tsx`: starts following the device's setting, so the sign-in screen follows it too.
- `frontend/src/ui/UserMenu.tsx` and `UserMenu.module.css`, with `UserMenu.test.tsx`.
- `frontend/src/ui/Sidebar.tsx` and `Sidebar.test.tsx`: the dark mode switch comes out.
- Deleted: `frontend/src/ui/ModeSwitch.tsx`, `ModeSwitch.module.css` and `ModeSwitch.test.tsx`.
- `frontend/src/theme.test.ts`.
- `e2e/mode.spec.ts` is replaced by `e2e/theme.spec.ts`. New: `e2e/user-menu.spec.ts`.

### Part F: running and deploying

- `package.json`: `dev:api` runs `backend.local:app`. New: `build` (the frontend build) and `start` (`uv run uvicorn backend.main:app --port 8000`).
- `playwright.config.ts`: the API server runs `backend.local:app`.
- `render.yaml` (new): one web service on the free plan. The build installs uv, then runs `uv sync --frozen`, `npm ci` and `npm run build`. It starts with `uv run uvicorn backend.main:app --host 0.0.0.0 --port $PORT`. It lists the three settings with `sync: false` and sets `TZ=Europe/Berlin`.
- `.env.example` (new): the three setting names, with no values.
- `.claude/agents/ui-check.md`: signs in through the local stand-in as Dana.
- `docs/TECH_STACK.md`: drops "for now it runs locally" and names Supabase and Render.
- `.github/workflows/ci.yml` stays as it is: it needs no secrets. Check this before writing that it's unchanged.

### New dependencies, and the case for each

- `alembic`: numbered migrations that run at start on SQLite and Postgres, with batch mode for SQLite's limited `ALTER TABLE`. A home-made runner would rebuild what Alembic already does.
- `psycopg[binary]`: SQLAlchemy needs a Postgres driver, and psycopg 3 is the one it recommends. The binary wheels need no compiler on Render.
- `pyjwt[crypto]`: checks Supabase's asymmetric signatures, and `PyJWKClient` fetches and caches the signing keys (concern 18). Checking tokens by hand would be a security risk.
- `python-dotenv`: already installed through `uvicorn[standard]`. It's listed directly because `settings.py` imports it.
- `@supabase/supabase-js`: Supabase's own client for email and password sign-in, which keeps the session and refreshes it. Only its auth part is used, never the Data API.

## Order of work

### Phase 1: sign-in and the database

0. **Contracts.** The lead fixes these, and each part's owner lands its stubs:
   - `CurrentPerson` comes from `backend.auth` and gives `Person(id, email, name)`.
   - `people.id`, `created_by` and `updated_by` are `String(36)`, the Supabase user id.
   - `person_out()` returns `{id, name, initials}`.
   - The frontend's `Person` type lives in `people.ts`. `Me` is `Person` plus the email. `useSession()` gives `{person, signOut}`.
   - `SearchBox()` and `UserMenu()` take no props. Part D lands a `SearchBox` that renders nothing, and part E a `UserMenu` that shows only the initials.
1. **Part A:** settings and engines, then migration 0001, which also stamps existing local files that have the tables but no migration history, then 0002. Then the middleware, the stand-in, `/api/me`, loading the sample data once, and `web.py`. Update `conftest.py` so every existing pytest passes signed in.
2. **Part F, scripts only:** `dev:api` and `playwright.config.ts` move to `backend.local:app` in the same commit as step 1, so `npm run dev` keeps working.
3. **Part B,** once step 1's columns are in: the backend stamping first, then the frontend.
4. **Part C,** alongside part B once step 1's routes are in: the auth client, the session, the sign-in screen, `api.ts`, the sign-in gate, the top bar and the e2e fixtures. Every existing e2e test passes signed in.
5. **Part F, the rest:** `render.yaml`, `.env.example`, `npm start`, `TECH_STACK.md` and `ui-check.md`.
6. **Lead:**
   - Ask the user to fill in `.env`, which agents can't edit.
   - Run `npm run build` and `npm start` against Supabase. The first start migrates and loads the sample data once. Sign in as a person added in Supabase's dashboard. Check that Supabase's security advisors report no table without row level security.
   - `npm run check` passes. Update the spec and `STATUS.md`, then commit.

### Phase 2: search

7. **Part D:** the route and its tests, then the search box (replacing the stub) and its e2e test. Then `npm run check`, the spec and `STATUS.md`, and a commit.

### Phase 3: the user menu

8. **Part E:** `theme.ts` and the inline script, then `UserMenu` (replacing the stub), then removing the mode switch. Then the e2e tests, `npm run check`, the spec and `STATUS.md`, and a commit.

### Then

9. Create the Render service from `render.yaml`, enter the three settings in Render's dashboard, and check the onrender.com address signed in.
10. Review with the reviewer agent against `docs/REVIEW.md`, run ui-check with `npm run dev`, fix what they find, follow `docs/IMPROVE.md`, and merge.

## Risks

- **Postgres behaves differently from SQLite, and CI only runs SQLite.** The traps: strict `GROUP BY`, where NULLs go when sorting, sorting names by locale versus byte order, `Decimal` from some aggregates, and the CHECK constraint on activities. To catch them:
  - Review every query in `backend/crm/` for these.
  - Add an optional pytest run against a local Postgres through `ACCOUNTABLE_TEST_DATABASE_URL`. It's skipped when that isn't set and never points at Supabase. Run it by hand once a phase.
  - Walk through every screen in the built app against Supabase.
- **Existing local SQLite files have no migration history.** `migrate()` stamps 0001 when the tables exist without `alembic_version`. A test covers a file made the old way.
- **The token has to be checked before routing and validation.** FastAPI dependencies run after JSON parsing and after a 404, so the check is a middleware. Tests send bad JSON and an unknown path without a token and expect 401.
- **The stand-in mustn't reach the live app (concern 19).** Only `backend/local.py` and the tests build local settings. The stand-in signs its tokens with its own key and a `kid` that isn't in Supabase's key set, so the Supabase app refuses them. A test covers this. The local signing key is made on first start in a git-ignored file beside the local database, so gitleaks has nothing to flag and a restart keeps you signed in.
- **Row level security needs raw SQL.** SQLAlchemy has nothing for `ALTER TABLE … ENABLE ROW LEVEL SECURITY`. It's the one exception to "no raw SQL": inside migration 0002, on Postgres only, over a fixed list of tables that includes `alembic_version`. It gets written into `architecture.md`.
- **Loading the sample data over Supabase's pooler could be slow** (about 400 rows inserted one at a time) on Render's first start. Insert in batches where the ids aren't needed, use one transaction, and time it on the first start.
- **Edits stop updating `updated_at` once `onupdate` is gone,** until part B sets it. Parts A and B land in the same phase, and `test_authorship.py` covers it.
- **The spec doesn't say that `updated_by` is null until the first change.** The lead adds that to `users.md`, along with the `/api/local-sign-in` route and the match span in `search.md`.
- **A session that ends mid-use** must show the sign-in screen at once, with no retry loop. Retries are off for 401, and `api.test.ts` covers it.
- **Ctrl+K is also a Chrome shortcut.** The box handles it on keydown and calls `preventDefault`. The e2e test covers it.
- **Render's Python runtime might not have Node for the build.** Check on the first deploy. If it's missing, switch the build to install Node, or use the Node runtime with uv installed.
- **The theme could flash on load or lose an earlier choice.** The inline script works out System before the page is drawn, and the storage key stays the same. Tests cover both.
- **Unit tests must stay under a second each.** Copy a template database instead of migrating for each test, make the JWT keys once per session, and use fake timers for search's short delay.
- **E2E speed.** Each test signs in with a token, not through the form. Only `signin.spec.ts` uses the form.

## Proof

### Unit tests: pytest

- **Settings:**
  - Local settings ignore `DATABASE_URL` and the Supabase settings, even when they're set.
  - Supabase settings refuse to start and name each missing setting.
- **Token check:**
  - Every route under `/api`, taken from the app's routes, answers 401 with no token, with an expired token, with a bad signature, with the wrong audience, and with a stand-in token on the Supabase app.
  - It answers 401 before 422 for bad JSON and before 404 for an unknown path.
  - The person comes from the token, never from the request body.
- **Stand-in:**
  - It accepts Dana and Sam with `accountable` and refuses anything else.
  - `/api/local-sign-in` doesn't exist in Supabase mode.
- **People:**
  - The name comes from `display_name`, or else from the email before the @.
  - Initials: "Dana Ortiz" gives DO, "sam.lee" gives SL, "jo" gives J, and names split at underscores and hyphens too.
  - A changed name is saved, and a person removed from Supabase keeps their name on their records.
- **Migrations:**
  - A new database ends up with the same schema as `tables.py`.
  - A file made the old way is stamped and migrated with its data kept.
  - The row level security statements are made for Postgres only.
- **Sample data:**
  - It's loaded on first start, and not again after every record is deleted.
  - A database that already has records gets the marker without being seeded.
  - `npm run seed` won't touch Supabase without `--supabase`, and with it waits for `yes` (tested without a connection).
- **Serving the page:**
  - A deep link gets `index.html` with the config holding the URL and the publishable key, and without `DATABASE_URL`.
  - An unknown `/api` path still answers 401.
- **Who added:**
  - Creating a record sets `created_by`, and `updated_by` stays null.
  - Sam editing Dana's record sets `updated_by` and `updated_at`.
  - The changes rules make are stamped with the person whose action caused them: customer promotion, clearing a contact's organization and clearing a deal's main contact.
  - A stage change is added by the person who moved the deal. Renumbering stamps nothing.
  - Sample records have nobody set. Timelines and the dashboard's recent activity carry `created_by`.
- **Search:**
  - It finds part of a name in any case.
  - Accented letters match ("müller" finds "Müller GmbH", É too), and `%` and `_` match only themselves.
  - Names that start with the text come first, then the rest alphabetically.
  - It returns at most 5 of each kind, with the totals.
  - An empty search or spaces only returns nothing, and the match span is right, including for ß.

### Unit tests: Vitest

- **Who added:**
  - `people.ts` shows "Sample data" when nobody is set, and builds the line.
  - The record pages show Added, and show Last changed only after a change.
  - The timeline and the recent activity show the name.
- **Sign-in:**
  - Without the config the app uses the stand-in.
  - The local client signs in, keeps the token and signs out.
  - The session loads `/api/me`, signing out clears the cache, and a 401 signs out and keeps the address.
  - The sign-in screen shows each error message, signs in with Enter, reads "Signing in…" while waiting, and shows the local note.
  - `api.ts` sends the Bearer header and doesn't retry a 401.
  - The app shows the sign-in screen at any address when signed out.
- **Search box:**
  - Ctrl+K or Cmd+K puts the cursor in it.
  - Results show in groups, with "and 7 more contacts" and "Nothing matches "acme"."
  - The match is bolded.
  - The arrow keys and Enter open a record and clear the box, and Esc closes the panel.
- **Theme:**
  - No saved choice means System, and an earlier light or dark choice is kept.
  - System follows a `matchMedia` change, and a choice is saved.
- **User menu:**
  - The initials button has your name as its label and tooltip, and opens with a click, Enter or Space.
  - It shows your name and email, with the current theme marked.
  - The arrow keys move between items, and Esc or a click outside closes it.
  - Sign out calls `signOut`.

Every unit test, in pytest and Vitest, runs in under a second, and coverage stays at 80% or more.

### End to end: Playwright

These run with the local stand-in and never reach Supabase. Each test fails on a console error or a request outside the app.

- **`signin.spec.ts`:**
  - Signed out, every address shows the sign-in screen with no sidebar.
  - A wrong password shows its error.
  - Signing in as Dana opens the address asked for, and a refresh keeps you signed in.
  - The API refuses requests with no token.
- **`authorship.spec.ts`:**
  - Dana adds an organization and Sam edits it. The page shows "Added Dana Ortiz · today" and "Last changed Sam Lee · today".
  - Sam's logged call shows his name on the timeline.
  - A sample record shows "Sample data".
- **`search.spec.ts`:**
  - An organization, a contact and a deal are each found by part of the name in another case, and opened by click and by keyboard.
  - Ctrl+K works.
- **`theme.spec.ts`:**
  - It starts on System and follows an emulated light and dark setting.
  - Dark turns every section dark and stays after a reload.
  - The theme applies before the app's code runs.
  - An earlier saved dark is kept.
- **`user-menu.spec.ts`:**
  - The menu works with the keyboard.
  - Sign out shows the sign-in screen at the same address, and the theme stays.
- **Every existing spec** passes signed in.

### By hand (success criteria 1 and 6)

- `npm run check` passes both with and without the settings in `.env`.
- `npm run build` then `npm start` against Supabase: sign in, add a record and see your name on it. Restart, and the sample data isn't loaded again.
- Supabase's security advisors are clean.
- After the deploy, the same check works at the onrender.com address.
