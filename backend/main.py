"""The Accountable API: everything under /api."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend import db
from backend.crm import router as crm_router
from backend.crm.schemas import FieldErrors

INVALID = "Check the highlighted fields."


def prepare_database() -> None:
    """Creates the tables, and fills them with sample data when the database file is new."""
    is_new = not db.db_path().exists()
    db.create_all()
    if is_new:
        from backend import seed

        seed.seed()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    prepare_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)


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
    if kind.startswith("date") or kind.startswith("datetime"):
        return "Enter a valid date."
    if kind == "value_error" and "email" in str(error.get("msg", "")).lower():
        return "Enter a valid email address."
    return str(error.get("msg", "Not valid."))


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


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(crm_router, prefix="/api")
