"""Checks the token on every /api request before routing, so a missing token answers 401 before a 404 or a 422."""

from collections.abc import Callable

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool
from starlette.middleware.base import BaseHTTPMiddleware

from backend.auth import Person
from backend.auth.tokens import KeysUnavailable, TokenChecker, TokenError
from backend.people import PeopleStore, person_from_claims

SIGN_IN = "Sign in to continue."
CANT_CHECK = "Couldn't check your sign-in. Try again in a moment."


def is_api(path: str) -> bool:
    return path == "/api" or path.startswith("/api/")


def bearer_token(request: Request) -> str | None:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer":
        return None
    return token.strip() or None


class TokenMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, checker: TokenChecker, people: PeopleStore, is_open: Callable[[Request], bool]):
        super().__init__(app)
        self.checker = checker
        self.people = people
        self.is_open = is_open

    async def dispatch(self, request: Request, call_next):
        if not is_api(request.url.path) or self.is_open(request):
            return await call_next(request)
        token = bearer_token(request)
        try:
            # In a thread: fetching Supabase's keys the first time and saving the person both block.
            person = await run_in_threadpool(self._person, token) if token else None
        except KeysUnavailable:
            # 503, not 401, so the browser keeps the session and the next request can try again.
            return JSONResponse({"detail": CANT_CHECK}, status_code=503)
        if person is None:
            return JSONResponse({"detail": SIGN_IN}, status_code=401)
        request.state.person = person
        return await call_next(request)

    def _person(self, token: str) -> Person | None:
        try:
            person = person_from_claims(self.checker.claims(token))
        except TokenError:
            return None
        self.people.save(person)
        return person
