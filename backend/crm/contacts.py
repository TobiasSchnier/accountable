"""Contacts: routes and the queries behind them."""

from typing import Any

from fastapi import APIRouter, HTTPException
from sqlalchemy import Connection, delete, func, select, update

from backend.auth import CurrentPerson, Person
from backend.crm import deals as deal_rules
from backend.crm.schemas import (
    ContactDeletePreview,
    ContactDetail,
    ContactIn,
    ContactRow,
    FieldErrors,
    Status,
)
from backend.crm.tables import activities, contacts, deals, organizations
from backend.db import get_engine, insert_row
from backend.people import added_by, authors_out, changed_by, differs, with_authors

router = APIRouter(prefix="/contacts", tags=["contacts"])


def contact_query():
    query = select(contacts, organizations.c.name.label("organization_name")).outerjoin(
        organizations, organizations.c.id == contacts.c.organization_id
    )
    return with_authors(query, contacts)


def get_contact(conn: Connection, contact_id: int) -> dict[str, Any]:
    row = conn.execute(contact_query().where(contacts.c.id == contact_id)).first()
    if row is None:
        raise HTTPException(404, "Contact not found.")
    return authors_out(row._mapping)


def _check_organization(conn: Connection, body: ContactIn) -> None:
    if body.organization_id is None:
        return
    if conn.scalar(select(organizations.c.id).where(organizations.c.id == body.organization_id)) is None:
        raise FieldErrors({"organization_id": "That organization no longer exists."})


@router.get("", response_model=list[ContactRow])
def list_contacts(status: Status | None = None):
    query = contact_query().order_by(contacts.c.name, contacts.c.id)
    if status is not None:
        query = query.where(contacts.c.status == status)
    with get_engine().connect() as conn:
        return [authors_out(r._mapping) for r in conn.execute(query)]


@router.post("", response_model=ContactRow, status_code=201)
def create_contact(body: ContactIn, person: CurrentPerson):
    with get_engine().begin() as conn:
        _check_organization(conn, body)
        new_id = insert_row(conn, contacts, **body.model_dump(), **added_by(person))
        return get_contact(conn, new_id)


@router.get("/{contact_id}", response_model=ContactDetail)
def read_contact(contact_id: int):
    with get_engine().connect() as conn:
        contact = get_contact(conn, contact_id)
        contact["deals"] = [
            deal_rules.deal_out(r)
            for r in conn.execute(
                deal_rules.deal_query().where(deals.c.contact_id == contact_id).order_by(deals.c.name, deals.c.id)
            )
        ]
        return contact


@router.put("/{contact_id}", response_model=ContactRow)
def update_contact(contact_id: int, body: ContactIn, person: CurrentPerson):
    with get_engine().begin() as conn:
        stored = get_contact(conn, contact_id)
        _check_organization(conn, body)
        values = body.model_dump()
        if differs(stored, values):
            conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**values, **changed_by(person)))
        return get_contact(conn, contact_id)


@router.get("/{contact_id}/delete-preview", response_model=ContactDeletePreview)
def contact_delete_preview(contact_id: int):
    with get_engine().connect() as conn:
        get_contact(conn, contact_id)
        return {
            "activities": conn.scalar(
                select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id)
            ),
            "deals": conn.scalar(select(func.count()).select_from(deals).where(deals.c.contact_id == contact_id)),
        }


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, person: CurrentPerson):
    """Deletes the contact's own activities. Their deals stay, with no main contact, and keep their activities."""
    with get_engine().begin() as conn:
        get_contact(conn, contact_id)
        _clear_main_contact(conn, contact_id, person)
        conn.execute(delete(activities).where(activities.c.contact_id == contact_id))
        conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def _clear_main_contact(conn: Connection, contact_id: int, person: Person) -> None:
    """Their deals lose their main contact, which counts as changed by whoever deleted the contact (concern 17)."""
    conn.execute(update(deals).where(deals.c.contact_id == contact_id).values(contact_id=None, **changed_by(person)))
