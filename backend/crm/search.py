"""GET /api/search: organizations, contacts and deals whose name contains the text, ignoring case.

Names are matched in Python with `str.casefold()`, not in SQL, so case folds the same way for every letter on SQLite
and Postgres (concern 21), and `%` and `_` are plain characters. A few hundred rows of each kind load quickly.
"""

from collections.abc import Iterable
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import select

from backend.crm.schemas import Stage, Status
from backend.crm.tables import contacts, deals, organizations
from backend.db import get_engine

router = APIRouter(tags=["search"])

SHOWN = 5


class Match(BaseModel):
    """Where the text matched in the name, as character positions: name[start:end]."""

    start: int
    end: int


class OrganizationHit(BaseModel):
    id: int
    name: str
    industry: str | None
    match: Match


class ContactHit(BaseModel):
    id: int
    name: str
    organization_name: str | None
    status: Status
    match: Match


class DealHit(BaseModel):
    id: int
    name: str
    organization_name: str
    stage: Stage
    value: int
    match: Match


class OrganizationResults(BaseModel):
    results: list[OrganizationHit]
    total: int


class ContactResults(BaseModel):
    results: list[ContactHit]
    total: int


class DealResults(BaseModel):
    results: list[DealHit]
    total: int


class SearchResults(BaseModel):
    organizations: OrganizationResults
    contacts: ContactResults
    deals: DealResults


def find(name: str, folded_text: str) -> Match | None:
    """Where `folded_text` occurs in `name`, ignoring case, in positions of the original name.

    Folding can change the length, as ß becomes ss, so each folded character remembers where it came from.
    """
    folded = ""
    origin: list[int] = []
    for position, character in enumerate(name):
        piece = character.casefold()
        folded += piece
        origin += [position] * len(piece)
    at = folded.find(folded_text)
    if at < 0:
        return None
    return Match(start=origin[at], end=origin[at + len(folded_text) - 1] + 1)


def ranked(rows: Iterable[dict[str, Any]], folded_text: str) -> dict[str, Any]:
    """Names that start with the text first, then the rest, each alphabetical: the first few, and how many match."""
    hits: list[tuple[Match, dict[str, Any]]] = []
    for row in rows:
        match = find(row["name"], folded_text)
        if match is not None:
            hits.append((match, row))
    hits.sort(key=lambda hit: (hit[0].start != 0, hit[1]["name"].casefold(), hit[1]["id"]))
    return {"results": [{**row, "match": match} for match, row in hits[:SHOWN]], "total": len(hits)}


def _queries():
    organization = organizations.alias("organization")
    return {
        "organizations": select(organizations.c.id, organizations.c.name, organizations.c.industry),
        "contacts": select(
            contacts.c.id, contacts.c.name, contacts.c.status, organization.c.name.label("organization_name")
        ).outerjoin(organization, organization.c.id == contacts.c.organization_id),
        "deals": select(
            deals.c.id, deals.c.name, deals.c.stage, deals.c.value, organization.c.name.label("organization_name")
        ).join(organization, organization.c.id == deals.c.organization_id),
    }


@router.get("/search", response_model=SearchResults)
def search(q: str = ""):
    folded_text = q.strip().casefold()
    if not folded_text:
        return {kind: {"results": [], "total": 0} for kind in ("organizations", "contacts", "deals")}
    with get_engine().connect() as conn:
        return {
            kind: ranked((dict(row._mapping) for row in conn.execute(query)), folded_text)
            for kind, query in _queries().items()
        }
