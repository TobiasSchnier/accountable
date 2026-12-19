"""Checks a token's signature, expiry, audience and role, without asking Supabase about each request (concern 18)."""

from collections.abc import Callable
from typing import Any

import jwt

# Supabase's asymmetric signing keys. Symmetric algorithms are never accepted.
ALGORITHMS = ["ES256", "RS256"]
AUDIENCE = "authenticated"


class TokenError(Exception):
    """The token is missing, expired, badly signed or not for a signed-in user."""


class KeysUnavailable(Exception):
    """Supabase's signing keys couldn't be fetched, so the token couldn't be checked either way."""


class TokenChecker:
    """Checks tokens against the public key that `key_for` finds for each one."""

    def __init__(self, key_for: Callable[[str], Any]):
        self._key_for = key_for

    def claims(self, token: str) -> dict[str, Any]:
        try:
            claims = jwt.decode(
                token,
                self._key_for(token),
                algorithms=ALGORITHMS,
                audience=AUDIENCE,
                options={"require": ["exp", "sub", "aud"]},
            )
        except jwt.PyJWKClientConnectionError as error:
            # Supabase is slow or down: the token may well be good, so this mustn't sign anyone out.
            raise KeysUnavailable(str(error)) from error
        except jwt.PyJWTError as error:
            raise TokenError(str(error)) from error
        if claims.get("role") != "authenticated" or not claims.get("email"):
            raise TokenError("Not a signed-in user.")
        return claims


def supabase_checker(supabase_url: str) -> TokenChecker:
    """Checks tokens against the project's published signing keys, fetched once and kept."""
    keys = jwt.PyJWKClient(f"{supabase_url}/auth/v1/.well-known/jwks.json", cache_keys=True, timeout=10)
    return TokenChecker(lambda token: keys.get_signing_key_from_jwt(token).key)
