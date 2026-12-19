"""Serves the built frontend: its files under /assets, and index.html at every other address outside /api."""

import json

from fastapi import FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from backend.auth.middleware import is_api
from backend.settings import Settings

CONFIG_ID = "accountable-config"


def page_with_config(html: str, settings: Settings) -> str:
    """Adds the settings the browser needs to sign in. Without them, as in local mode, it uses the stand-in."""
    if settings.is_local:
        return html
    config = {"supabaseUrl": settings.supabase_url, "supabasePublishableKey": settings.publishable_key}
    # Escaping < keeps the JSON from closing the script element early.
    data = json.dumps(config).replace("<", "\\u003c")
    return html.replace("</head>", f'<script type="application/json" id="{CONFIG_ID}">{data}</script></head>', 1)


def serve_frontend(app: FastAPI, settings: Settings) -> None:
    index = settings.frontend_dist / "index.html"
    if not index.exists():
        return  # Under `npm run dev`, Vite serves the frontend.
    page = page_with_config(index.read_text(encoding="utf-8"), settings)
    app.mount("/assets", StaticFiles(directory=settings.frontend_dist / "assets", check_dir=False), name="assets")

    # A page address has no route, so it ends as a 404: the frontend's router decides what it shows.
    async def page_or_not_found(request: Request, exc: Exception):
        if request.method in ("GET", "HEAD") and not is_api(request.url.path):
            return HTMLResponse(page, headers={"Cache-Control": "no-cache"})
        assert isinstance(exc, HTTPException)
        return await http_exception_handler(request, exc)

    app.add_exception_handler(404, page_or_not_found)
