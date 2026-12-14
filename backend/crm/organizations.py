"""Organizations: routes and the queries behind them."""

from typing import Any

from fastapi import APIRouter, HTTPException
from sqlalchemy import Connection, delete, func, insert, select, update

from backend.crm import deals as deal_rules
from backend.crm.schemas import (
    OrganizationDeletePreview,
    OrganizationDetail,
    OrganizationIn,
    OrganizationListItem,
    OrganizationRow,
)
from backend.crm.tables import activities, contacts, deals, organizations
from backend.db import get_engine

router = APIRouter(tags=["organizations"])


def get_organization(conn: Connection, organization_id: int) -> dict[str, Any]:
    row = conn.execute(select(organizations).where(organizations.c.id == organization_id)).first()
    if row is None:
        raise HTTPException(404, "Organization not found.")
    return dict(row._mapping)


@router.get("/organizations", response_model=list[OrganizationListItem])
def list_organizations():
    contact_count = (
        select(contacts.c.organization_id, func.count().label("n"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    open_deals = (
        select(deals.c.organization_id, func.count().label("n"), func.sum(deals.c.value).label("value"))
        .where(deal_rules.open_deals_filter())
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            organizations,
            func.coalesce(contact_count.c.n, 0).label("contact_count"),
            func.coalesce(open_deals.c.n, 0).label("open_deal_count"),
            func.coalesce(open_deals.c.value, 0).label("open_value"),
        )
        .outerjoin(contact_count, contact_count.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
        .order_by(organizations.c.name, organizations.c.id)
    )
    with get_engine().connect() as conn:
        return [dict(r._mapping) for r in conn.execute(query)]


@router.post("/organizations", response_model=OrganizationRow, status_code=201)
def create_organization(body: OrganizationIn):
    with get_engine().begin() as conn:
        new_id = conn.execute(insert(organizations).values(**body.model_dump())).inserted_primary_key[0]
        return get_organization(conn, new_id)


@router.get("/organizations/{organization_id}", response_model=OrganizationDetail)
def read_organization(organization_id: int):
    with get_engine().connect() as conn:
        organization = get_organization(conn, organization_id)
        organization["contacts"] = [
            dict(r._mapping)
            for r in conn.execute(
                select(contacts.c.id, contacts.c.name, contacts.c.job_title, contacts.c.status)
                .where(contacts.c.organization_id == organization_id)
                .order_by(contacts.c.name, contacts.c.id)
            )
        ]
        organization["deals"] = [
            deal_rules.deal_out(r)
            for r in conn.execute(
                deal_rules.deal_query()
                .where(deals.c.organization_id == organization_id)
                .order_by(deals.c.name, deals.c.id)
            )
        ]
        return organization


@router.put("/organizations/{organization_id}", response_model=OrganizationRow)
def update_organization(organization_id: int, body: OrganizationIn):
    with get_engine().begin() as conn:
        get_organization(conn, organization_id)
        conn.execute(update(organizations).where(organizations.c.id == organization_id).values(**body.model_dump()))
        return get_organization(conn, organization_id)


def _deal_ids(conn: Connection, organization_id: int) -> list[int]:
    return list(conn.scalars(select(deals.c.id).where(deals.c.organization_id == organization_id)))


@router.get("/organizations/{organization_id}/delete-preview", response_model=OrganizationDeletePreview)
def organization_delete_preview(organization_id: int):
    with get_engine().connect() as conn:
        get_organization(conn, organization_id)
        deal_ids = _deal_ids(conn, organization_id)
        return {
            "contacts": conn.scalar(
                select(func.count()).select_from(contacts).where(contacts.c.organization_id == organization_id)
            ),
            "deals": len(deal_ids),
            "activities": conn.scalar(
                select(func.count()).select_from(activities).where(activities.c.deal_id.in_(deal_ids))
            ),
        }


@router.delete("/organizations/{organization_id}", status_code=204)
def delete_organization(organization_id: int):
    """Keeps the contacts, without an organization, and deletes the deals and their activities."""
    with get_engine().begin() as conn:
        get_organization(conn, organization_id)
        conn.execute(
            update(contacts).where(contacts.c.organization_id == organization_id).values(organization_id=None)
        )
        deal_ids = _deal_ids(conn, organization_id)
        stages = set(conn.scalars(select(deals.c.stage).where(deals.c.id.in_(deal_ids))))
        deal_rules.delete_deal_rows(conn, deal_ids)
        conn.execute(delete(organizations).where(organizations.c.id == organization_id))
        for stage in stages:
            deal_rules.renumber(conn, deal_rules.column_ids(conn, stage))


@router.get("/industries", response_model=list[str])
def list_industries():
    with get_engine().connect() as conn:
        query = (
            select(organizations.c.industry)
            .where(organizations.c.industry.is_not(None))
            .distinct()
            .order_by(organizations.c.industry)
        )
        return list(conn.scalars(query))
