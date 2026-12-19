"""The app for `npm run dev` and the end-to-end tests: the local SQLite file and the stand-in for sign-in."""

from backend.app import create_app
from backend.settings import local_settings

app = create_app(local_settings())
