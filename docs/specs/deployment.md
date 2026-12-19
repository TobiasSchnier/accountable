# Spec: deployment

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. How sign-in works is in [users.md](users.md), and the commands and the build in [architecture.md](architecture.md).

## Decisions

22. **Supabase's Data API and the publishable key.** Supabase offers every table in the `public` schema through its own Data API, and the browser holds the publishable key that unlocks it. *Decision:* every Accountable table has row level security switched on with no policies, so the Data API returns nothing. The backend connects with the database's own credentials in `DATABASE_URL`, which aren't held back by row level security, and is the only way to the data. Migration `0002` switches it on for the tables that exist then; a later migration that adds a table must switch it on for that table too, or the Data API serves it. `backend/tests/test_migrations.py` fails until it does.
23. **Render's free plan goes to sleep.** A free web service stops after 15 minutes with no visits, and the next visit waits about a minute while it starts again. A free Supabase project is paused after a week with no use. *Decision:* accept both. The first visit after a quiet spell is slow, and the speed target in [quality.md](quality.md) applies once the service is awake. A paused Supabase project is restored from Supabase's dashboard.

## Three ways to run it

| How | Database | Sign-in | Address |
|---|---|---|---|
| `npm run dev`, for development | The local SQLite file `data/accountable.db` | The local stand-in ([users.md](users.md#local-stand-in)) | http://localhost:5173 |
| The built app on this computer, `npm run build` then `npm start` | Postgres on Supabase | Supabase Auth | http://localhost:8000 |
| Render | Postgres on Supabase | Supabase Auth | Its onrender.com address |

- `npm run dev` and the tests ignore `DATABASE_URL` and the Supabase settings, even when `.env` holds them, and need no internet connection.
- The built app runs on this computer just as it runs on Render: the same build, the same start command and the same Supabase project, with the settings read from `.env`. It refuses to start, with a message naming what's missing, unless all three settings are there.

## Settings

| Setting | What it is | Where it's used |
|---|---|---|
| `DATABASE_URL` | The Postgres connection string of the Supabase project. On Render it is the session pooler's, since Render's free plan can't reach Supabase's direct address | The backend only |
| `SUPABASE_URL` | The Supabase project's address | The backend, to fetch the signing keys, and the browser, to sign in |
| `SUPABASE_PUBLISHABLE_KEY` | The project's publishable key, which is safe in a browser | The browser, to sign in |

The browser gets `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the page the backend serves, so no API route has to answer before sign-in. It never gets `DATABASE_URL` or any secret key. Locally the settings live in `.env`, which git ignores, and on Render they are entered in Render's dashboard.

## Render

- `render.yaml` at the repo root describes one web service on the free plan, in Render's Frankfurt region, beside the Supabase project, so each database query stays in Frankfurt. Render can't move a service to another region once it is made. It names the three settings without their values, so Render asks for them, and sets `TZ`, the team's time zone (concern 11), to `Europe/Berlin`.
- Render builds the frontend and installs the backend, then starts FastAPI on the port Render gives it. FastAPI serves the built frontend and the API from that one service, with `/api` for the API and the frontend's page at every other address, so a refresh works everywhere.
- The build installs uv, then runs `uv sync --frozen`, `npm ci` and `npm run build`. Render checks the service is up at `/`, since every `/api` route answers 401 without a token.
- Each push to `main` deploys. The CI job on GitHub still uses no secrets and never reaches Supabase.

## The database

- The tables are created and changed by numbered migrations. On start, the backend applies any that haven't run yet, on Postgres and on SQLite alike, before it answers any request.
- Supabase gets the sample data once, on the first start ([sample-data.md](sample-data.md), concern 24).
- Moving data from the local SQLite file to Supabase isn't part of Accountable.
