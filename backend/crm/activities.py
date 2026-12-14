"""Activities: logging, editing, deleting and marking done, and the contact and deal timelines."""

from datetime import datetime
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlalchemy import Connection, delete, insert, or_, select, update

from backend.crm.deals import get_deal, now
from backend.crm.contacts import get_contact
from backend.crm.schemas import ActivityIn, ActivityRow, ActivityUpdate, DonePatch, FieldErrors, TimelineEntry
from backend.crm.tables import activities, contacts, deals
from backend.db import get_engine

router = APIRouter(tags=["activities"])


def entry_query():
    """Activities with the names of the contact or deal they belong to."""
    return (
        select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name"))
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
    )


def newest_first(query):
    return query.order_by(activities.c.occurred_at.desc(), activities.c.id.desc())


def local_time(moment: datetime) -> datetime:
    """Stored times are the computer's local time, without a zone, to the second."""
    if moment.tzinfo is not None:
        moment = moment.astimezone().replace(tzinfo=None)
    return moment.replace(microsecond=0)


def get_activity(conn: Connection, activity_id: int) -> dict[str, Any]:
    row = conn.execute(select(activities).where(activities.c.id == activity_id)).first()
    if row is None:
        raise HTTPException(404, "Activity not found.")
    return dict(row._mapping)


def _loggable(conn: Connection, activity_id: int) -> dict[str, Any]:
    activity = get_activity(conn, activity_id)
    if activity["type"] == "stage_change":
        raise HTTPException(409, "Stage changes can't be edited or deleted.")
    return activity


@router.post("/activities", response_model=ActivityRow, status_code=201)
def log_activity(body: ActivityIn):
    if (body.contact_id is None) == (body.deal_id is None):
        raise FieldErrors({"contact_id": "Log the activity on a contact or a deal, not both."})
    with get_engine().begin() as conn:
        if body.contact_id is not None:
            get_contact(conn, body.contact_id)
        else:
            get_deal(conn, body.deal_id)
        values = body.model_dump()
        values["occurred_at"] = local_time(values["occurred_at"] or now())
        new_id = conn.execute(insert(activities).values(**values)).inserted_primary_key[0]
        return get_activity(conn, new_id)


@router.put("/activities/{activity_id}", response_model=ActivityRow)
def edit_activity(activity_id: int, body: ActivityUpdate):
    with get_engine().begin() as conn:
        _loggable(conn, activity_id)
        values = body.model_dump()
        values["occurred_at"] = local_time(values["occurred_at"])
        conn.execute(update(activities).where(activities.c.id == activity_id).values(**values))
        return get_activity(conn, activity_id)


@router.patch("/activities/{activity_id}", response_model=ActivityRow)
def mark_done(activity_id: int, body: DonePatch):
    with get_engine().begin() as conn:
        activity = _loggable(conn, activity_id)
        if activity["follow_up_date"] is None:
            raise HTTPException(409, "Only follow-ups can be marked done.")
        conn.execute(update(activities).where(activities.c.id == activity_id).values(done=body.done))
        return get_activity(conn, activity_id)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: int):
    with get_engine().begin() as conn:
        _loggable(conn, activity_id)
        conn.execute(delete(activities).where(activities.c.id == activity_id))


@router.get("/contacts/{contact_id}/timeline", response_model=list[TimelineEntry])
def contact_timeline(contact_id: int):
    """The contact's activities, plus everything on the deals they're the main contact of now."""
    with get_engine().connect() as conn:
        get_contact(conn, contact_id)
        led = select(deals.c.id).where(deals.c.contact_id == contact_id)
        query = entry_query().where(or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(led)))
        return [dict(r._mapping) for r in conn.execute(newest_first(query))]


@router.get("/deals/{deal_id}/timeline", response_model=list[TimelineEntry])
def deal_timeline(deal_id: int):
    with get_engine().connect() as conn:
        get_deal(conn, deal_id)
        query = entry_query().where(activities.c.deal_id == deal_id)
        return [dict(r._mapping) for r in conn.execute(newest_first(query))]
