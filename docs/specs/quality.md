# Spec: quality and tests

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas.

## Quality

- **Speed:** with a few hundred of each record, every page loads and every search, sort or drop responds in under 200 ms on a normal laptop with `npm run dev`. On Render it also takes the time to reach Render and Supabase, and the first visit after a quiet spell waits for the service to wake ([deployment.md](deployment.md#decisions), concern 23).
- **Persistence:** every change is saved by the backend before the app shows it as saved, except card moves, which are shown first and undone if saving fails. Everything survives a refresh and a restart.
- **Internet:** the built app needs an internet connection, for Supabase. `npm run dev` and the tests need none. Nothing else is loaded from the internet: the fonts and libraries are bundled.
- **Browser:** the current Google Chrome. The console stays free of errors and warnings in normal use.
- **Accessibility:** contrast meets the targets in [Colors](visual-design.md#colors), in both modes. Everything can be reached with the keyboard, with a visible focus ring. Icon buttons have labels, and charts have a text summary for screen readers. The sign-in form, the search results and the user menu work with the keyboard alone and are announced to screen readers.
- **Security:** signed out, no API route returns any data. The browser holds only the publishable key and the signed-in person's session. No secret is in the repo, and the CI job uses none.

## Tests

- **Backend (pytest),** against a temporary database:
  - every rule (the Rules and Deleting parts of the area files, section 3 in the [index](../spec.md#section-numbers)): stage probabilities, close dates, customer promotion, the hand-set probability, reopening and its cleared close date, card order after moves, the delete rules and delete-preview counts, and timelines including deal activities on the main contact
  - every dashboard figure, against a small fixed data set
  - validation errors
  - sign-in: every route refusing a missing, expired or badly signed token, and a stand-in token when the stand-in is off; the user taken from the token; the person's name and initials; and the built app refusing to start without its settings
  - who added and last changed each record, including the changes the rules make (concern 17), and "Sample data" for sample records
  - search: part of a name in any case, accented letters, `%` and `_`, the order and the counts
  - the migrations on a new database, the sample data loaded only once, and `npm run seed` refusing to touch Supabase without `--supabase`
- **Frontend (Vitest):** date and money formatting, late and overdue checks, client-side search and sort, the form validation, reading and saving the theme, with System following the device and an earlier light or dark choice kept, initials, the sign-in screen, the search box and the user menu, and the screens and shared components, with at least 80% coverage. Every unit test, in Vitest and pytest, runs in under a second on this computer, because CI runs on a much slower machine.
- **End to end (Playwright with Chrome):** these start the app on its own ports with its own database and the local stand-in for sign-in, and sign in as Dana Ortiz or Sam Lee. They never reach Supabase. They cover: the sign-in screen at every address when signed out, a wrong password, signing in and out, and the API refusing without a token; who added and last changed a record, added by one local person and changed by the other; search finding an organization, a contact and a deal and opening it; a smoke test of the sample data, the fonts, and refresh and back on every address; every table fitting its panel from 1280 wide with the sample data, loaded again for that test, and scrolling sideways to its Delete buttons below that, with phone numbers on one line; create, search, sort, edit and delete for each table, with checks after a reload; the status filter; dragging between and within columns, with totals and a reload; adding a deal in a column; logging an activity and seeing it on both timelines; marking a follow-up done from the dashboard; the dashboard figures changing after a deal is won; the reset command; and the theme in the user menu, which starts on System, follows the device's light and dark setting, turns the app dark on every section when Dark is chosen and keeps it after a reload. Each test also fails if the browser console shows an error. `npm run check` passes the same whether or not `.env` holds the Supabase settings.
