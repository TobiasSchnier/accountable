# Spec: search

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. The top bar it sits in is in [shared.md](shared.md#layout), and its look in [visual-design.md](visual-design.md#chosen-design). The search boxes above the tables are separate and filter only their own table ([shared.md](shared.md#tables-organizations-contacts-deals)).

## Decisions

21. **Ignoring case the same on SQLite and Postgres.** SQLite's own case folding only covers A to Z, while Postgres also folds letters such as Ü and É, so the same search could find different records locally and on Supabase. *Decision:* the backend folds case the same way on both, for every letter, so "müller" finds "Müller GmbH" everywhere. `%` and `_` in the search are plain characters.

## Search box

- The top bar holds one search box, with the placeholder "Search organizations, contacts and deals". Ctrl+K, or Cmd+K on a Mac, puts the cursor in it from anywhere in the app, and the box shows that shortcut.
- It searches as you type, from the first character, once typing pauses for 150 ms, ignoring spaces at either end. While the next results load, the last ones stay. It finds organizations, contacts and deals whose name contains the text, ignoring case (concern 21). Only names are searched.
- The results open in a panel under the box, in three groups in this order: Organizations, Contacts and Deals. A group with no results is left out.
  - In each group, names that start with the text come first, then the rest, each in alphabetical order. Each group shows its first 5, and a muted line says how many more match, such as "and 7 more contacts".
  - An organization shows its name and industry. A contact shows their name, their organization ("No organization" when they have none, as in the Contacts table) and a status badge. A deal shows its name, its organization, a stage badge and its value.
  - The part of each name that matches is in semibold.
- When nothing matches, the panel says "Nothing matches "acme"."
- The Up and Down arrow keys move through the results across the groups, going round from the last to the first, and the first result is ready for Enter. Enter or a click opens the record, and Esc or a click outside closes the panel, keeping the text, and typing opens it again. Opening a record clears the box.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/search?q=` | Organizations, contacts and deals whose name contains `q`, ignoring case: the first 5 of each kind, in the order above, and how many of each match in all |

Each result carries `match`, `{start, end}`: where the text matched, counted in characters of the name, for the semibold part. The backend loads the names and matches them itself, with Python's `casefold()`, which is how concern 21 is met: `ß` matches `ss`, and the positions still point at the name as written.
