# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It summarizes the whole product as it stands today and indexes the area files. Then read only the area files in `docs/specs/` that the current change touches.

- `docs/spec.md`: what Accountable is and does, its scope, and an index of the area files, the concerns and the old section numbers that code comments cite
- `docs/specs/<area>.md`: one file per product area (such as `deals.md`, `dashboard.md`, `visual-design.md`), holding how that area behaves, looks and is built, and the concerns about it
- `docs/changes/<branch name>/`: one folder per change, named after its branch, holding its `intent.md` (what the change is for) and `plan.md` (how it gets built). Read only the current branch's folder (`git branch --show-current`). The other folders are finished changes: don't read them
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them in every change
- `docs/STATUS.md`: what's done so far

A change that alters the product updates, on its branch and in the same change, every area file in `docs/specs/` that it affects, and `docs/spec.md` when the summary, scope or index changes, so the spec stays true once the change is merged. A new area gets its own file and a row in the index. That includes what you decide during the build: anything a user would notice that the spec doesn't say yet, and any departure from the intent or plan, goes into the spec, not only into `docs/STATUS.md`. Don't write that something is unchanged unless you checked it.

Update `docs/STATUS.md` when you finish a piece of work. Besides the result, note in a line each what the checks, the person or a subagent caught along the way, so `docs/IMPROVE.md` has something to go on.

When a step needs the person (filling in `.env`, a push, a dashboard setting), ask at that step and wait. Don't build the next phase on a path that has never run against the real service, or leave it under "Still to do".

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.

## Checks

Run `npm run check` from the repo root before calling any work done, and fix failures until it passes. It runs Prettier, ESLint, ruff format, ruff check, tsc, ty and gitleaks, then `npm test` with at least 80% unit test coverage, and ends with a PASS/FAIL summary. `npm run check:quick` runs the same without the end-to-end tests, for quick feedback. `npm run format` fixes the formatting. Fix what a check finds instead of loosening its settings; if a rule doesn't suit the project, ask first.

Hooks back this up. When you finish a turn, `npm run check:quick` runs and sends any failure back to you once: fix it. Edits to `.env` are blocked, as is any shell command that names it, even in text it writes to another file: write such text with the file tools, and tell the user what to change in `.env` instead. A pre-commit hook formats, lints, typechecks and scans the staged files.

## Tests

`npm test` runs the test suites alone. It runs every suite in turn, even after one fails: the frontend typecheck, Vitest unit tests, pytest API tests and Playwright end-to-end tests (in installed Google Chrome). It ends with a PASS/FAIL summary and exits non-zero if any suite failed. Fix failures until it passes. Run one suite with `npm run test:unit`, `npm run test:api` or `npm run test:e2e`.

Run each new or changed Playwright test five times (`npx playwright test <file> --repeat-each=5`) and once in the full suite, which shares one database, so a test mustn't depend on what earlier tests leave there. A test that fails once and passes on a rerun is flaky: fix it or record it in `docs/STATUS.md`, never report it as passing.
