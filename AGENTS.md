# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today.

- `docs/spec.md`: what Accountable is and does, how it behaves and looks, and how it's built
- `docs/changes/<branch name>/`: one folder per change, named after its branch, holding its `intent.md` (what the change is for) and `plan.md` (how it gets built). Read only the current branch's folder (`git branch --show-current`). The other folders are finished changes: don't read them
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them in every change
- `docs/STATUS.md`: what's done so far

A change that alters the product updates `docs/spec.md` on its branch, so the spec stays true once the change is merged.

Update `docs/STATUS.md` when you finish a piece of work

## Tests

Run `npm test` from the repo root before calling any work done. It runs every suite in turn, even after one fails: the frontend typecheck, Vitest unit tests, pytest API tests and Playwright end-to-end tests (in installed Google Chrome). It ends with a PASS/FAIL summary and exits non-zero if any suite failed. Fix failures until it passes. Run one suite with `npm run test:unit`, `npm run test:api` or `npm run test:e2e`.
