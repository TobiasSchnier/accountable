# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Tests

Run `npm test` from the repo root before calling any work done. It runs every suite in turn, even after one fails: the frontend typecheck, Vitest unit tests, pytest API tests and Playwright end-to-end tests (in installed Google Chrome). It ends with a PASS/FAIL summary and exits non-zero if any suite failed. Fix failures until it passes. Run one suite with `npm run test:unit`, `npm run test:api` or `npm run test:e2e`.
