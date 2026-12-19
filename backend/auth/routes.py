"""GET /api/me: the signed-in person."""

from fastapi import APIRouter
from pydantic import BaseModel

from backend.auth import CurrentPerson
from backend.people import initials

router = APIRouter()


class Me(BaseModel):
    id: str
    name: str
    email: str
    initials: str


@router.get("/me", response_model=Me)
def me(person: CurrentPerson):
    return {"id": person.id, "name": person.name, "email": person.email, "initials": initials(person.name)}
