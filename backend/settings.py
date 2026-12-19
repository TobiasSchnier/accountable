"""How the app is set up: local (`npm run dev` and the tests) or against Supabase (the built app and Render)."""

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv

DEFAULT_DB_PATH = Path("data/accountable.db")
FRONTEND_DIST = Path("frontend/dist")
SUPABASE_SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


@dataclass(frozen=True)
class Settings:
    mode: Literal["local", "supabase"]
    database_url: str
    frontend_dist: Path = FRONTEND_DIST
    # Supabase mode only
    supabase_url: str | None = None
    publishable_key: str | None = None
    # Local mode only: the stand-in's signing key, made on first start beside the local database
    local_key_path: Path | None = None

    @property
    def is_local(self) -> bool:
        return self.mode == "local"


def local_settings(db_path: Path | None = None, key_path: Path | None = None) -> Settings:
    """The local SQLite file and the stand-in for sign-in. Never reads `DATABASE_URL` or the Supabase settings."""
    path = db_path or Path(os.environ.get("ACCOUNTABLE_DB", DEFAULT_DB_PATH))
    return Settings(
        mode="local",
        database_url=f"sqlite:///{path}",
        local_key_path=key_path or path.parent / "local-signing-key.pem",
    )


def supabase_settings(env_file: Path | str = ".env") -> Settings:
    """Postgres and sign-in on Supabase. Real environment variables win over `.env`, so Render's values are used there.

    Exits with a message naming each missing setting, so the built app can't fall back to the stand-in (concern 19).
    """
    load_dotenv(env_file, override=False)
    values = {name: os.environ.get(name, "").strip() for name in SUPABASE_SETTINGS}
    missing = [name for name, value in values.items() if not value]
    if missing:
        raise SystemExit(
            f"Accountable can't start without these settings: {', '.join(missing)}. "
            "Put them in .env on this computer, or in Render's dashboard."
        )
    return Settings(
        mode="supabase",
        database_url=values["DATABASE_URL"],
        supabase_url=values["SUPABASE_URL"].rstrip("/"),
        publishable_key=values["SUPABASE_PUBLISHABLE_KEY"],
    )
