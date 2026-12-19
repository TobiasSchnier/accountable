"""Builds the Accountable app for the given settings: the API under /api, and the built frontend everywhere else."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend import db
from backend.auth import local, routes
from backend.auth.middleware import TokenMiddleware
from backend.auth.tokens import supabase_checker
from backend.crm.router import router as crm_router
from backend.crm.schemas import FieldErrors
from backend.people import PeopleStore
from backend.settings import Settings
from backend.web import serve_frontend

INVALID = "Check the highlighted fields."
LOCAL_SIGN_IN = ("POST", "/api/local-sign-in")


def create_app(settings: Settings) -> FastAPI:
    db.configure(settings.database_url)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        from backend.seed import load_sample_data_once

        db.migrate()
        load_sample_data_once()
        yield

    # The built app doesn't publish its API's description: nothing about it is open before sign-in.
    openapi_url = "/openapi.json" if settings.is_local else None
    app = FastAPI(title="Accountable", lifespan=lifespan, openapi_url=openapi_url)
    _add_error_handlers(app)
    _add_sign_in(app, settings)
    app.include_router(routes.router, prefix="/api")
    app.include_router(crm_router, prefix="/api")
    app.add_api_route("/api/health", health)
    serve_frontend(app, settings)
    return app


def _add_sign_in(app: FastAPI, settings: Settings) -> None:
    if settings.is_local:
        assert settings.local_key_path is not None
        stand_in = local.LocalSignIn(local.load_or_make_key(settings.local_key_path))
        app.state.local_sign_in = stand_in
        app.include_router(local.router, prefix="/api")
        checker = stand_in.checker()
    else:
        assert settings.supabase_url is not None
        checker = supabase_checker(settings.supabase_url)

    def is_open(request: Request) -> bool:
        return settings.is_local and (request.method, request.url.path) == LOCAL_SIGN_IN

    app.add_middleware(TokenMiddleware, checker=checker, people=PeopleStore(), is_open=is_open)


def health() -> dict[str, str]:
    return {"status": "ok"}


def _message(error: dict) -> str:
    kind = error.get("type", "")
    ctx = error.get("ctx") or {}
    if kind in ("missing", "string_too_short"):
        return "Required."
    if kind == "string_too_long":
        return f"Use {ctx.get('max_length')} characters or fewer."
    if kind == "greater_than_equal":
        return f"Must be {ctx.get('ge')} or more."
    if kind == "less_than_equal":
        return f"Must be {ctx.get('le')} or less."
    if kind == "literal_error":
        return f"Choose one of: {ctx.get('expected', '').replace(chr(39), '')}."
    if kind in ("int_parsing", "int_from_float", "int_type"):
        return "Enter a whole number."
    if kind.startswith(("date", "datetime")):
        return "Enter a valid date."
    if kind == "value_error" and "email" in str(error.get("msg", "")).lower():
        return "Enter a valid email address."
    return str(error.get("msg", "Not valid."))


def _add_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def validation_failed(_request: Request, exc: RequestValidationError):
        errors: dict[str, str] = {}
        for error in exc.errors():
            loc = [str(part) for part in error.get("loc", ()) if part not in ("body", "query", "path")]
            field = loc[0] if loc else "_"
            errors.setdefault(field, _message(error))
        return JSONResponse({"detail": INVALID, "errors": errors}, status_code=422)

    @app.exception_handler(FieldErrors)
    async def field_errors(_request: Request, exc: FieldErrors):
        return JSONResponse({"detail": INVALID, "errors": exc.errors}, status_code=422)
