# Spec: quality and tests

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas.

## Quality

- **Speed:** with a few hundred of each record, every page loads and every search, sort or drop responds in under 200 ms on a normal laptop.
- **Persistence:** every change is saved by the backend before the app shows it as saved, except card moves, which are shown first and undone if saving fails. Everything survives a refresh and a restart.
- **Offline:** nothing is loaded from the internet.
- **Browser:** the current Google Chrome. The console stays free of errors and warnings in normal use.
- **Accessibility:** contrast meets the targets in [Colors](visual-design.md#colors), in both modes. Everything can be reached with the keyboard, with a visible focus ring. Icon buttons have labels, and charts have a text summary for screen readers.

## Tests

- **Backend (pytest),** against a temporary database:
  - every rule (the Rules and Deleting parts of the area files, section 3 in the [index](../spec.md#section-numbers)): stage probabilities, close dates, customer promotion, the hand-set probability, reopening and its cleared close date, card order after moves, the delete rules and delete-preview counts, and timelines including deal activities on the main contact
  - every dashboard figure, against a small fixed data set
  - validation errors
- **Frontend (Vitest):** date and money formatting, late and overdue checks, client-side search and sort, the form validation, reading and saving the mode, and the screens and shared components, with at least 80% coverage.
- **End to end (Playwright with Chrome):** these start the app on its own ports with its own database. They cover: a smoke test of the sample data, the fonts, and refresh and back on every address; create, search, sort, edit and delete for each table, with checks after a reload; the status filter; dragging between and within columns, with totals and a reload; adding a deal in a column; logging an activity and seeing it on both timelines; marking a follow-up done from the dashboard; the dashboard figures changing after a deal is won; the reset command; and the mode switch, which starts in light mode, turns the app dark on every section and keeps dark mode after a reload. Each test also fails if the browser console shows an error.
