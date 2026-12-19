"""Deals: stages and their rules, the routes, and the queries behind them."""

from datetime import date, datetime
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlalchemy import Connection, and_, delete, func, insert, select, update

from backend.auth import CurrentPerson, Person
from backend.crm.schemas import (
    DealDeletePreview,
    DealIn,
    DealRow,
    FieldErrors,
    MoveIn,
    MoveOut,
)
from backend.crm.tables import activities, contacts, deals, organizations
from backend.db import get_engine, insert_row
from backend.people import added_by, authors_out, changed_by, differs, with_authors

router = APIRouter(prefix="/deals", tags=["deals"])

STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
OPEN_STAGES = ["New", "Qualified", "Proposal", "Negotiation"]
CLOSED_STAGES = ["Won", "Lost"]
PROBABILITY = {"New": 10, "Qualified": 20, "Proposal": 40, "Negotiation": 60, "Won": 100, "Lost": 0}
CLOSE_DATE_REQUIRED = "Enter the date the deal was won or lost."


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None, today: date | None = None) -> bool:
    """Open, with a close date before today."""
    return is_open(stage) and close_date is not None and close_date < (today or date.today())


def now() -> datetime:
    return datetime.now().replace(microsecond=0)


# The stage rules (spec section 3, concerns 3 and 4), shared by creating, editing and moving


def apply_stage_change(
    conn: Connection, person: Person, deal_id: int | None, before: dict[str, Any] | None, after: dict[str, Any]
) -> dict[str, Any]:
    """Returns `after` with the stage rules applied, and records their side effects as `person`'s.

    `before` is the stored deal, or None when the deal is being created. `after` holds the
    submitted values: stage, probability (None for "not given"), close_date and contact_id.
    A probability or close date that differs from the stored one was changed by hand in this
    save, and the typed value wins over the rule. A new deal keeps any close date it is given,
    and one created in Won or Lost without a date gets today.
    """
    values = dict(after)
    stage = values["stage"]
    today = date.today()

    if before is None:
        if values.get("probability") is None:
            values["probability"] = PROBABILITY[stage]
        if not is_open(stage) and values.get("close_date") is None:
            values["close_date"] = today
        if stage == "Won":
            _make_customer(conn, person, values.get("contact_id"))
        return values

    if stage == before["stage"]:
        if values.get("probability") is None:
            values["probability"] = before["probability"]
        return values

    probability_typed = values.get("probability") is not None and values["probability"] != before["probability"]
    if not probability_typed:
        values["probability"] = PROBABILITY[stage]

    date_typed = values.get("close_date") != before["close_date"]
    if not is_open(stage) and not date_typed:
        values["close_date"] = today
    elif is_open(stage) and not is_open(before["stage"]) and not date_typed:
        values["close_date"] = None

    if stage == "Won":
        _make_customer(conn, person, values.get("contact_id"))

    conn.execute(
        insert(activities).values(
            type="stage_change",
            deal_id=deal_id,
            description="",
            occurred_at=now(),
            from_stage=before["stage"],
            to_stage=stage,
            **added_by(person),
        )
    )
    return values


def _make_customer(conn: Connection, person: Person, contact_id: int | None) -> None:
    """Counts as a change to the contact by whoever won the deal (concern 17)."""
    if contact_id is not None:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id, contacts.c.status != "Customer")
            .values(status="Customer", **changed_by(person))
        )


# Card positions


def column_ids(conn: Connection, stage: str, leave_out: int | None = None) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return [i for i in conn.scalars(query) if i != leave_out]


def renumber(conn: Connection, ids: list[int]) -> None:
    """Gives the cards positions 0 to n-1 in the order given."""
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id, deals.c.position != position).values(position=position))


def bottom_position(conn: Connection, stage: str) -> int:
    highest = conn.scalar(select(func.max(deals.c.position)).where(deals.c.stage == stage))
    return 0 if highest is None else highest + 1


# Queries


def deal_query():
    org = organizations.alias("org")
    person = contacts.alias("person")
    query = (
        select(deals, org.c.name.label("organization_name"), person.c.name.label("contact_name"))
        .join(org, org.c.id == deals.c.organization_id)
        .outerjoin(person, person.c.id == deals.c.contact_id)
    )
    return with_authors(query, deals)


def deal_out(row) -> dict[str, Any]:
    data = authors_out(row._mapping)
    data["is_late"] = is_late(data["stage"], data["close_date"])
    data["expected_revenue"] = data["value"] * data["probability"] / 100
    return data


def get_deal(conn: Connection, deal_id: int) -> dict[str, Any]:
    row = conn.execute(deal_query().where(deals.c.id == deal_id)).first()
    if row is None:
        raise HTTPException(404, "Deal not found.")
    return deal_out(row)


def delete_deal_rows(conn: Connection, deal_ids: list[int]) -> None:
    """Deletes deals and their activities, including stage changes."""
    if not deal_ids:
        return
    conn.execute(delete(activities).where(activities.c.deal_id.in_(deal_ids)))
    conn.execute(delete(deals).where(deals.c.id.in_(deal_ids)))


def _check_links(conn: Connection, body: DealIn, before: dict[str, Any] | None) -> int | None:
    """Checks the organization and main contact (concern 6), and returns the contact to store."""
    if conn.scalar(select(organizations.c.id).where(organizations.c.id == body.organization_id)) is None:
        raise FieldErrors({"organization_id": "Choose an organization."})
    contact_id = body.contact_id
    if contact_id is None:
        return None
    contact_org = conn.execute(select(contacts.c.organization_id).where(contacts.c.id == contact_id)).first()
    if contact_org is None:
        raise FieldErrors({"contact_id": "That contact no longer exists."})
    if contact_org.organization_id == body.organization_id:
        return contact_id
    if before is not None:
        same_contact = contact_id == before["contact_id"]
        if same_contact and body.organization_id == before["organization_id"]:
            return contact_id  # The contact moved organization later: the deal keeps them.
        if same_contact:
            return None  # The deal moved organization: its contact isn't there, so it's cleared.
    raise FieldErrors({"contact_id": "Choose a contact at this deal's organization."})


# Routes


@router.get("", response_model=list[DealRow])
def list_deals():
    with get_engine().connect() as conn:
        rows = conn.execute(deal_query().order_by(deals.c.name, deals.c.id))
        return [deal_out(r) for r in rows]


@router.post("", response_model=DealRow, status_code=201)
def create_deal(body: DealIn, person: CurrentPerson):
    with get_engine().begin() as conn:
        contact_id = _check_links(conn, body, None)
        values = apply_stage_change(conn, person, None, None, {**body.model_dump(), "contact_id": contact_id})
        values["position"] = bottom_position(conn, values["stage"])
        deal_id = insert_row(conn, deals, **values, **added_by(person))
        return get_deal(conn, deal_id)


@router.get("/{deal_id}", response_model=DealRow)
def read_deal(deal_id: int):
    with get_engine().connect() as conn:
        return get_deal(conn, deal_id)


@router.put("/{deal_id}", response_model=DealRow)
def update_deal(deal_id: int, body: DealIn, person: CurrentPerson):
    with get_engine().begin() as conn:
        before = get_deal(conn, deal_id)
        contact_id = _check_links(conn, body, before)
        values = apply_stage_change(conn, person, deal_id, before, {**body.model_dump(), "contact_id": contact_id})
        # A won or lost deal keeps its close date, or the dashboard couldn't count it (spec section 2).
        if not is_open(values["stage"]) and values["close_date"] is None:
            raise FieldErrors({"close_date": CLOSE_DATE_REQUIRED})
        if not differs(before, values):
            return before
        stage_changed = values["stage"] != before["stage"]
        if stage_changed:
            values["position"] = bottom_position(conn, values["stage"])
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**values, **changed_by(person)))
        if stage_changed:
            renumber(conn, column_ids(conn, before["stage"]))
        return get_deal(conn, deal_id)


@router.post("/{deal_id}/move", response_model=MoveOut)
def move_deal(deal_id: int, body: MoveIn, person: CurrentPerson):
    """Puts the card at `index` in the `stage` column and applies the stage rules if the stage changed.

    Only a change of stage counts as a change to the deal: positions aren't shown (concern 17).
    """
    with get_engine().begin() as conn:
        before = get_deal(conn, deal_id)
        if body.stage != before["stage"]:
            after = {
                "stage": body.stage,
                "probability": before["probability"],
                "close_date": before["close_date"],
                "contact_id": before["contact_id"],
            }
            values = apply_stage_change(conn, person, deal_id, before, after)
            conn.execute(update(deals).where(deals.c.id == deal_id).values(**values, **changed_by(person)))
            renumber(conn, column_ids(conn, before["stage"], leave_out=deal_id))
        ids = column_ids(conn, body.stage, leave_out=deal_id)
        ids.insert(min(body.index, len(ids)), deal_id)
        renumber(conn, ids)
        return {"deal": get_deal(conn, deal_id), "column": ids}


@router.get("/{deal_id}/delete-preview", response_model=DealDeletePreview)
def deal_delete_preview(deal_id: int):
    with get_engine().connect() as conn:
        get_deal(conn, deal_id)
        count = conn.scalar(select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id))
        return {"activities": count}


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int):
    with get_engine().begin() as conn:
        deal = get_deal(conn, deal_id)
        delete_deal_rows(conn, [deal_id])
        renumber(conn, column_ids(conn, deal["stage"]))


def open_deals_filter():
    return deals.c.stage.in_(OPEN_STAGES)


def late_filter(today: date):
    return and_(open_deals_filter(), deals.c.close_date.is_not(None), deals.c.close_date < today)
