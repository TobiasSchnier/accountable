"""The local stand-in for Supabase sign-in, for `npm run dev` and the tests only (concern 19).

It signs its tokens with a key of its own, made on first start in a git-ignored file beside the local database, and a
key id that isn't in Supabase's key set, so the built app refuses them.
"""

from datetime import UTC, datetime, timedelta
from pathlib import Path

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from backend.auth import Person
from backend.auth.tokens import AUDIENCE, TokenChecker

KEY_ID = "accountable-local"
PASSWORD = "accountable"
TOKEN_LIFETIME = timedelta(days=30)
NO_MATCH = "That email and password don't match."

LOCAL_PEOPLE = {
    person.email: person
    for person in (
        Person(id="local-dana-ortiz", email="dana@accountable.example", name="Dana Ortiz"),
        Person(id="local-sam-lee", email="sam@accountable.example", name="Sam Lee"),
    )
}


def load_or_make_key(path: Path) -> ec.EllipticCurvePrivateKey:
    """The stand-in's private key, kept across restarts so a restart keeps you signed in."""
    if path.exists():
        key = serialization.load_pem_private_key(path.read_bytes(), password=None)
        if isinstance(key, ec.EllipticCurvePrivateKey):
            return key
    key = ec.generate_private_key(ec.SECP256R1())
    path.parent.mkdir(parents=True, exist_ok=True)
    pem = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    path.write_bytes(pem)
    return key


class LocalSignIn:
    def __init__(self, key: ec.EllipticCurvePrivateKey):
        self._key = key

    def token_for(self, person: Person) -> str:
        """A token shaped like Supabase's, so the backend checks it the same way."""
        now = datetime.now(UTC)
        claims = {
            "sub": person.id,
            "email": person.email,
            "aud": AUDIENCE,
            "role": "authenticated",
            "user_metadata": {"display_name": person.name},
            "iat": now,
            "exp": now + TOKEN_LIFETIME,
        }
        return jwt.encode(claims, self._key, algorithm="ES256", headers={"kid": KEY_ID})

    def sign_in(self, email: str, password: str) -> str:
        person = LOCAL_PEOPLE.get(email.strip().lower())
        if person is None or password != PASSWORD:
            raise HTTPException(400, NO_MATCH)
        return self.token_for(person)

    def checker(self) -> TokenChecker:
        public_key = self._key.public_key()

        def key_for(token: str):
            if jwt.get_unverified_header(token).get("kid") != KEY_ID:
                raise jwt.InvalidKeyError("Not signed by the local stand-in.")
            return public_key

        return TokenChecker(key_for)


class SignInIn(BaseModel):
    email: str
    password: str


class SignInOut(BaseModel):
    access_token: str


router = APIRouter()


@router.post("/local-sign-in", response_model=SignInOut)
def local_sign_in(body: SignInIn, request: Request):
    stand_in: LocalSignIn = request.app.state.local_sign_in
    return {"access_token": stand_in.sign_in(body.email, body.password)}
