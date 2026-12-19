# Spec: sample data

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas.

## Decisions

24. **Sample data on Supabase only once.** The team's real records go into Supabase, so the sample data mustn't come back. If it were loaded whenever the tables are empty, a team that had deleted everything would get it back on the next start. *Decision:* the backend loads the sample data the first time it starts on a new database, and records that it did. It never loads it again on its own, even if every record is deleted. Only `npm run seed -- --supabase` loads it again. A database that already has records but no such note, such as a local file from before this rule, gets the note without the sample data.

## Sample data

The seed script is in `backend/` and run by `npm run seed`, which resets the local SQLite file only ([architecture.md](architecture.md)). It uses a fixed random seed, so every reset gives the same records, dated relative to today. Sample records have no person as who added or changed them, and show "Sample data" ([users.md](users.md#who-added-and-changed-a-record)).

- **25 organizations** in at least six industries, such as software, manufacturing, retail, healthcare, logistics and professional services. They have made-up but plausible names and `.example` websites, so no real company is named.
- **75 contacts,** about 30 leads, 20 qualified and 25 customers, with 3 to 4 at most organizations and a few with no organization.
- **60 deals:**
  - about 30 open, spread over the four open stages, with values from €5,000 to €250,000, close dates over the next four months, and 4 or 5 late
  - about 20 won and 10 lost, closed across the last 12 months so every month of the charts has data
  - some stage-change entries on deals, so their timelines and the recent activity show moves
- **About 200 activities** across contacts and deals, of all three types. About 10 have open follow-ups, a few of them overdue, one or two due today and the rest in the next two weeks.
- Every won deal's main contact is a Customer.
