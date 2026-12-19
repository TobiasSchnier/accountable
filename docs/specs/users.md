# Spec: users and sign-in

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. How the app is run and where Supabase fits is in [deployment.md](deployment.md), and the look of the sign-in screen and the user menu in [visual-design.md](visual-design.md#chosen-design).

## Decisions

16. **Where a person's name comes from.** Supabase keeps people's names, but the records need to show who added them, including people who aren't signed in now. *Decision:* the backend keeps a row for each person who has signed in, with their Supabase user id, email and name, and updates it from their token whenever these change. The name is `display_name` from their Supabase user metadata or, if that isn't set, the part of their email before the @. Someone removed in Supabase keeps their name on the records they added.
17. **What counts as a change for "last changed".** *Decision:* any save that changes a record's own fields, including the changes the rules make for someone: the contact made a Customer when their deal is won, a contact's organization cleared when the organization is deleted, and a deal's main contact cleared when the contact is deleted. Each counts as changed by the person whose action caused it. Renumbering the other cards in a column after a move doesn't count, since positions aren't shown.
18. **Checking the token on every request without slowing it down.** Asking Supabase about every request would add a round trip each time. *Decision:* the backend checks each token's signature against the Supabase project's published signing keys, which it fetches once and keeps, and checks its expiry and that it is for a signed-in user. This needs the project's JWT signing keys to be asymmetric, which is Supabase's default for new projects. If the keys can't be fetched, as when Supabase is slow or down, the token can't be judged either way, so the backend answers 503 and the browser keeps the session rather than signing a good token out.
19. **The stand-in for sign-in must never reach the live app.** *Decision:* the stand-in only works when `npm run dev` or the tests start the backend and say so. The built app always uses Supabase and refuses to start if any Supabase setting is missing, so it can't fall back to the stand-in.

## People

- People are added, given a password and removed in Supabase's dashboard. There is no sign-up page, and Accountable has no screen for managing people.
- Everyone signed in sees and can change everything. There are no roles or permissions.
- A person is shown by their name (concern 16) and, in the user menu, by their initials: the first letter of the first and of the last word of the name, in capitals. Words are split at spaces, dots, underscores and hyphens, and a one-word name gives one letter. For example, "Dana Ortiz" gives DO, "sam.lee" gives SL and "jo" gives J.

## Sign-in screen

- Signed out, every address shows the sign-in screen in place of the page, with no sidebar or top bar. Once signed in, the page at that address appears, so a shared link still works.
- The screen shows the wordmark and tagline, the heading "Sign in", an Email field, a Password field and a "Sign in" button. Enter in either field signs in. While it waits, the button reads "Signing in…" and can't be pressed again.
- Errors show under the field or above the button, in plain words: "Enter your email.", "Enter your password.", "That email and password don't match." and "Couldn't reach the sign-in service. Try again."
- Under the form, in muted text: "No account yet? Ask whoever looks after Accountable to add you." With the local stand-in, its own note takes this place ([Local stand-in](#local-stand-in)).
- There is no "Forgot password", no sign-up and no other way to sign in.

## Session

- Signing in keeps you signed in across a refresh and a restart of the browser, until you sign out or the session ends. Supabase keeps the session fresh while the app is open.
- If the API refuses the token, the app shows the sign-in screen at the same address. Anything typed in an open form is lost.
- If the API can't check the token (503), the session is kept: the page shows its usual load error, and the next request or reload tries again.
- When you come back to the app's window, it loads again what the page shows, so changes others made in the meantime appear without a refresh.
- **Sign out** is in the user menu. It ends the session, forgets every record the browser has loaded, and shows the sign-in screen at the same address. The theme stays (concern 14).

## User menu

- The top bar's right end shows your initials in a round button, with your name as its label for screen readers and as a tooltip. Click, Enter or Space opens the menu below it. Esc, a click outside it or choosing an item closes it.
- The menu shows, in order: your name and, under it, your email in muted text; **Theme**, with three choices, Light, Dark and System, the current one marked ([visual-design.md](visual-design.md#decisions), concern 14); and **Sign out**.
- The arrow keys move between the items and Tab leaves the menu.

## Who added and changed a record

- Every organization, contact, deal and activity records who added it and when, and who last changed it and when (concern 17). The sample data has no person, and shows "Sample data" as who added it.
- Each record page's details panel ends with two rows: **Added**, such as "Dana Ortiz · 13.12.2026", and **Last changed**, such as "Sam Lee · 15.12.2026". Last changed shows only once the record has been changed after it was added.
- Each timeline entry, including stage changes, and each entry in the dashboard's recent activity shows who added it after its date and time, such as "13.12.2026 14:30 · Dana Ortiz". A stage change is added by the person who changed the stage.

## Local stand-in

When `npm run dev` or the tests run the app (concern 19), sign-in uses a stand-in instead of Supabase, so nobody's real password is needed and nothing reaches Supabase.

- The sign-in screen looks and works the same. It accepts two local people, Dana Ortiz (`dana@accountable.example`) and Sam Lee (`sam@accountable.example`), with the password `accountable`, and refuses anything else with the usual error.
- Under the form, in muted text, in place of the no-account note, it says: "Local sign-in. Use dana@accountable.example or sam@accountable.example with the password accountable."
- The screen signs in through `POST /api/local-sign-in` with the email and password, which answers `{"access_token": ...}`, or 400 with "That email and password don't match.". It is the only route open without a token, and it exists only when the stand-in is on.
- The stand-in signs its tokens with a key of its own, which it makes the first time and keeps in `local-signing-key.pem`, beside the local database, so a restart keeps you signed in. A token lasts 30 days, and the browser keeps it in local storage.
- The backend checks the stand-in's tokens the same way it checks Supabase's, so every API route still refuses without one. The built app knows nothing of the stand-in's key, so it refuses those tokens.

## API

- Every route under `/api` needs `Authorization: Bearer <token>`. Without a valid token it answers 401 with `{"detail": "Sign in to continue."}`, before anything else, including bad input and unknown addresses. The user comes from the token, never from the request. If Supabase's signing keys can't be fetched, it answers 503 with `{"detail": "Couldn't check your sign-in. Try again in a moment."}` instead.
- Every organization, contact, deal and activity in a response carries `created_at`, `created_by`, `updated_at` and `updated_by`. A person is `{id, name, initials}`, or `null` for the sample data. `updated_by` is `null` until the record is first changed, and a save that changes none of its fields leaves `updated_at` and `updated_by` as they were.

| Method and path | Purpose |
|---|---|
| `GET /api/me` | The signed-in person: id, name, email and initials |
