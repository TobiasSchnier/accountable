"""The built app, for `npm start` and Render: Postgres and sign-in on Supabase, never the stand-in (concern 19)."""

from backend.app import create_app
from backend.settings import supabase_settings

app = create_app(supabase_settings())
