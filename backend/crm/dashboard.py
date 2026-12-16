"""GET /api/dashboard: every figure from spec section 4, worked out from the data."""

from datetime import date
from typing import Any

from fastapi import APIRouter
from sqlalchemy import Connection, select

from backend.crm.activities import entry_query, newest_first
from backend.crm.deals import OPEN_STAGES, is_late
from backend.crm.schemas import Dashboard
from backend.crm.tables import activities, deals
from backend.db import get_engine

router = APIRouter(tags=["dashboard"])

FUNNEL_STAGES = [*OPEN_STAGES, "Won"]


def month_start(day: date, months_back: int = 0) -> date:
    index = day.year * 12 + day.month - 1 - months_back
    return date(index // 12, index % 12 + 1, 1)


def last_12_months(today: date) -> list[date]:
    """The first day of the current month and of the 11 before it, oldest first."""
    return [month_start(today, back) for back in range(11, -1, -1)]


def _open_pipeline(all_deals: list[dict], today: date) -> dict:
    open_deals = [d for d in all_deals if d["stage"] in OPEN_STAGES]
    by_stage: list[dict[str, Any]] = []
    for stage in OPEN_STAGES:
        xs = [d for d in open_deals if d["stage"] == stage]
        by_stage.append(
            {
                "stage": stage,
                "count": len(xs),
                "value": sum(d["value"] for d in xs),
                "expected": sum(d["value"] * d["probability"] / 100 for d in xs),
            }
        )
    return {
        "value": sum(s["value"] for s in by_stage),
        "count": len(open_deals),
        "late_count": sum(1 for d in open_deals if is_late(d["stage"], d["close_date"], today)),
        "expected": sum(s["expected"] for s in by_stage),
        "by_stage": by_stage,
    }


def _months(all_deals: list[dict], today: date) -> tuple[list[dict], dict]:
    months = last_12_months(today)
    rows: dict[date, dict[str, Any]] = {m: {"month": m, "revenue": 0, "won": 0, "lost": 0} for m in months}
    for deal in all_deals:
        if deal["stage"] not in ("Won", "Lost") or deal["close_date"] is None:
            continue
        row = rows.get(month_start(deal["close_date"]))
        if row is None:
            continue
        if deal["stage"] == "Won":
            row["won"] += 1
            row["revenue"] += deal["value"]
        else:
            row["lost"] += 1
    won = sum(r["won"] for r in rows.values())
    lost = sum(r["lost"] for r in rows.values())
    figures = {
        "revenue": sum(r["revenue"] for r in rows.values()),
        "count": won,
        "lost_count": lost,
        "win_rate": round(won * 100 / (won + lost)) if won + lost else None,
    }
    return list(rows.values()), figures


def _funnel(all_deals: list[dict]) -> list[dict]:
    """Each open or won deal counts at its stage and every stage before it. Lost deals are left out."""
    funnel = []
    for i, stage in enumerate(FUNNEL_STAGES):
        reached = [d for d in all_deals if d["stage"] in FUNNEL_STAGES[i:]]
        value = sum(d["value"] for d in reached)
        before = funnel[-1]["value"] if funnel else None
        funnel.append(
            {
                "stage": stage,
                "count": len(reached),
                "value": value,
                "share": round(value * 100 / before) if before else None,
            }
        )
    return funnel


def _follow_ups(conn: Connection, today: date) -> dict:
    query = (
        entry_query()
        .where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
    )
    groups: dict[str, list] = {"overdue": [], "today": [], "upcoming": []}
    for row in conn.execute(query):
        entry = dict(row._mapping)
        due = entry["follow_up_date"]
        group = "overdue" if due < today else "today" if due == today else "upcoming"
        groups[group].append(entry)
    return groups


@router.get("/dashboard", response_model=Dashboard)
def dashboard():
    today = date.today()
    with get_engine().connect() as conn:
        all_deals = [dict(r._mapping) for r in conn.execute(select(deals))]
        months, won = _months(all_deals, today)
        return {
            "today": today,
            "open": _open_pipeline(all_deals, today),
            "won": won,
            "months": months,
            "funnel": _funnel(all_deals),
            "follow_ups": _follow_ups(conn, today),
            "recent": [dict(r._mapping) for r in conn.execute(newest_first(entry_query()).limit(10))],
        }
