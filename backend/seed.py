"""Sample data from spec section 7, dated relative to today.

`python -m backend.seed` empties the local tables and fills them again, inside the existing file,
so it works while the app is running. With `--supabase` it does the same to Supabase, once answered `yes`.
A fixed random seed gives the same records every time.
"""

import argparse
import calendar
import random
from collections.abc import Callable
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, delete, exists, insert, select
from sqlalchemy.engine import make_url

from backend import db
from backend.crm.dashboard import month_start
from backend.crm.deals import PROBABILITY, STAGES
from backend.crm.tables import activities, app_state, contacts, deals, organizations
from backend.settings import local_settings, supabase_settings

LOADED = "sample_data_loaded"
RECORD_TABLES = (activities, deals, contacts, organizations)

# [name, industry, how many contacts]
ORGANIZATIONS = [
    ("Halden Logistics", "Logistics", 4),
    ("Brightwater Health", "Healthcare", 3),
    ("Rivermint Retail", "Retail", 4),
    ("Elmstead Tools", "Manufacturing", 2),
    ("Pinecrest Insurance", "Financial services", 4),
    ("Arcadia Print", "Manufacturing", 3),
    ("Nordlicht Energy", "Energy", 3),
    ("Solace Care Homes", "Healthcare", 3),
    ("Fenwick Legal", "Professional services", 2),
    ("Copperline Freight", "Logistics", 3),
    ("Harbor & Vine", "Retail", 3),
    ("Juniper Clinics", "Healthcare", 4),
    ("Vantor Robotics", "Manufacturing", 3),
    ("Greyfield Partners", "Professional services", 3),
    ("Saltmarsh Foods", "Food and drink", 3),
    ("Lumen Dental", "Healthcare", 2),
    ("Bluepeak Analytics", "Software", 2),
    ("Ferro & Lane Manufacturing", "Manufacturing", 4),
    ("Orchard Retail Group", "Retail", 3),
    ("Kestrel Software", "Software", 3),
    ("Atlas Packaging", "Manufacturing", 3),
    ("Marlow Advisory", "Professional services", 3),
    ("Cobalt Freight", "Logistics", 2),
    ("Quarry Works", "Construction", 2),
    ("Tidewater Studios", "Media", 1),
]

NOTES = {
    "Harbor & Vine": "Family-run wine and deli chain, 14 shops.",
    "Pinecrest Insurance": "Procurement needs three quotes for anything over €50,000.",
    "Marlow Advisory": "Prefers quarterly invoicing.",
    "Juniper Clinics": "Twelve clinics, central IT team in the head office.",
}

# The contact named on each organization's deals, and their job title
MAIN_CONTACTS = {
    "Halden Logistics": ("Mara Lindqvist", "Head of Operations"),
    "Brightwater Health": ("Owen Achterberg", "IT Director"),
    "Rivermint Retail": ("Priya Natarajan", "Head of Digital"),
    "Pinecrest Insurance": ("Daniel Okafor", "Claims Director"),
    "Arcadia Print": ("Sofia Brandt", "Production Manager"),
    "Nordlicht Energy": ("Jonas Weber", "Head of Innovation"),
    "Solace Care Homes": ("Hannah Price", "Operations Director"),
    "Fenwick Legal": ("Leo Marchetti", "Managing Partner"),
    "Copperline Freight": ("Ruth Ellison", "Fleet Manager"),
    "Harbor & Vine": ("Tomás Rivera", "Owner"),
    "Juniper Clinics": ("Amara Osei", "Head of IT"),
    "Vantor Robotics": ("Felix Hartmann", "Plant Manager"),
    "Greyfield Partners": ("Nina Kowalski", "Finance Director"),
    "Saltmarsh Foods": ("Ben Castillo", "Quality Manager"),
    "Lumen Dental": ("Grace Liu", "Practice Manager"),
    "Ferro & Lane Manufacturing": ("Ivan Petrov", "Engineering Director"),
    "Orchard Retail Group": ("Chloe Martin", "Store Systems Lead"),
    "Kestrel Software": ("Ravi Menon", "CTO"),
    "Atlas Packaging": ("Elena Novak", "Operations Manager"),
    "Marlow Advisory": ("Isabel Fry", "COO"),
    "Cobalt Freight": ("Marcus Doyle", "Commercial Director"),
    "Quarry Works": ("Sam Whitfield", "Site Director"),
}

FIRST_NAMES = [
    "Alex",
    "Bea",
    "Carlos",
    "Dana",
    "Emil",
    "Fatima",
    "George",
    "Helena",
    "Ines",
    "Jakob",
    "Kira",
    "Liam",
    "Maya",
    "Niko",
    "Olivia",
    "Pavel",
    "Quinn",
    "Rosa",
    "Stefan",
    "Tara",
    "Umar",
    "Vera",
    "Will",
    "Yara",
    "Zoe",
    "Anton",
    "Clara",
    "David",
    "Eva",
    "Finn",
    "Greta",
    "Hugo",
    "Ida",
    "Jonas",
    "Lena",
    "Mateo",
]
LAST_NAMES = [
    "Adler",
    "Barros",
    "Chen",
    "Dahl",
    "Evans",
    "Fischer",
    "Garcia",
    "Hansen",
    "Ibsen",
    "Jensen",
    "Klein",
    "Larsen",
    "Moreau",
    "Nilsen",
    "Owens",
    "Patel",
    "Quist",
    "Rossi",
    "Schmidt",
    "Torres",
    "Ueda",
    "Vogel",
    "Walsh",
    "Young",
    "Zimmer",
    "Berg",
    "Costa",
    "Doherty",
    "Ek",
    "Foster",
    "Grant",
    "Holm",
]
JOB_TITLES = [
    "Procurement Manager",
    "Finance Manager",
    "IT Manager",
    "Operations Analyst",
    "Office Manager",
    "Buyer",
    "Project Manager",
    "Head of Sales",
    "Facilities Manager",
    "Systems Administrator",
    "Marketing Manager",
    "Logistics Coordinator",
    "HR Manager",
    "Data Analyst",
    None,
]

# [name, organization, main contact, stage, value, days from today to close, probability set by hand]
OPEN_DEALS = [
    ("Route planning pilot", "Halden Logistics", True, "New", 18000, 75),
    ("Patient portal", "Brightwater Health", True, "New", 64000, 108),
    ("Store analytics", "Rivermint Retail", True, "New", 22500, 92),
    ("Shop-floor tablets", "Elmstead Tools", False, "New", 9800, 61),
    ("Policy admin review", "Pinecrest Insurance", True, "New", 41000, 120),
    ("Label printers", "Arcadia Print", True, "New", 6400, 38),
    ("Energy dashboard", "Nordlicht Energy", True, "New", 27000, 117),
    ("Care rota software", "Solace Care Homes", True, "New", 15500, -8),
    ("Contract archive", "Fenwick Legal", True, "New", 12000, 96),
    ("Fleet telematics", "Copperline Freight", True, "Qualified", 88000, 76),
    ("E-commerce replatform", "Harbor & Vine", True, "Qualified", 120000, 107),
    ("Lab data integration", "Juniper Clinics", True, "Qualified", 46500, 40),
    ("Vision inspection cameras", "Vantor Robotics", True, "Qualified", 73000, 65),
    ("Payroll consolidation", "Greyfield Partners", True, "Qualified", 31000, -15),
    ("Cold-chain sensors", "Saltmarsh Foods", True, "Qualified", 39500, 88),
    ("Clinic scheduling", "Lumen Dental", True, "Qualified", 17800, 47),
    ("Analytics seats", "Bluepeak Analytics", False, "Qualified", 8200, 5),
    ("Warehouse scanners", "Halden Logistics", True, "Proposal", 54000, 33),
    ("Line automation phase 2", "Ferro & Lane Manufacturing", True, "Proposal", 215000, 103),
    ("Claims workflow", "Pinecrest Insurance", True, "Proposal", 96000, -3),
    ("POS hardware refresh", "Orchard Retail Group", True, "Proposal", 142000, 61),
    ("Support renewal 2027", "Kestrel Software", True, "Proposal", 28000, 18),
    ("Packaging line sensors", "Atlas Packaging", True, "Proposal", 61500, 54),
    ("Print fleet lease", "Arcadia Print", True, "Proposal", 23400, 9),
    ("Group-wide CRM rollout", "Marlow Advisory", True, "Negotiation", 178000, 38, 70),
    ("Freight API licence", "Cobalt Freight", True, "Negotiation", 67000, 5),
    ("Clinic network upgrade", "Juniper Clinics", True, "Negotiation", 112000, -11),
    ("Robot cell maintenance", "Vantor Robotics", True, "Negotiation", 49000, 26),
    ("Store Wi-Fi refresh", "Rivermint Retail", True, "Negotiation", 38500, 16),
    ("Quarry telemetry", "Quarry Works", True, "Negotiation", 54800, 32),
]

# [name, organization, main contact, stage, value, months back, day of the month], most recent first
CLOSED_DEALS = [
    ("Robot cell install", "Vantor Robotics", True, "Won", 61200, 0, 4),
    ("Claims portal", "Pinecrest Insurance", True, "Won", 83900, 1, 18),
    ("Advisory retainer", "Greyfield Partners", True, "Won", 25000, 2, 30),
    ("Imaging archive", "Brightwater Health", True, "Won", 27000, 2, 15),
    ("Fleet tablets", "Halden Logistics", True, "Won", 58500, 2, 2),
    ("Tooling inventory", "Elmstead Tools", False, "Won", 30000, 3, 25),
    ("Cold storage audit", "Saltmarsh Foods", True, "Won", 44100, 3, 10),
    ("Resident app", "Solace Care Homes", True, "Won", 35000, 4, 26),
    ("Line sensors", "Ferro & Lane Manufacturing", True, "Won", 61400, 4, 5),
    ("Kiosk rollout", "Orchard Retail Group", True, "Won", 52300, 5, 16),
    ("Document portal", "Fenwick Legal", True, "Won", 34000, 6, 22),
    ("Smart meters pilot", "Nordlicht Energy", True, "Won", 54000, 6, 3),
    ("Lease renewal", "Arcadia Print", True, "Won", 25000, 7, 29),
    ("Depot scanners", "Copperline Freight", True, "Won", 39800, 7, 12),
    ("Training days", "Marlow Advisory", True, "Won", 23000, 8, 27),
    ("Annual licences", "Kestrel Software", True, "Won", 48200, 8, 8),
    ("Website rebuild", "Harbor & Vine", True, "Won", 36000, 9, 19),
    ("Barcode labels", "Atlas Packaging", True, "Won", 27000, 10, 24),
    ("Scheduling module", "Lumen Dental", True, "Won", 31500, 10, 6),
    ("Data warehouse setup", "Bluepeak Analytics", False, "Won", 42000, 11, 14),
    ("Tablet refresh", "Lumen Dental", True, "Lost", 9500, 0, 8),
    ("Packaging ERP", "Atlas Packaging", True, "Lost", 48000, 1, 12),
    ("Solar monitoring", "Nordlicht Energy", True, "Lost", 36500, 2, 21),
    ("HR suite", "Marlow Advisory", True, "Lost", 57000, 3, 28),
    ("Clinic kiosks", "Juniper Clinics", True, "Lost", 22000, 3, 4),
    ("Print MIS", "Arcadia Print", True, "Lost", 31000, 5, 23),
    ("Plant survey", "Quarry Works", True, "Lost", 12000, 6, 9),
    ("Loyalty app", "Rivermint Retail", True, "Lost", 44000, 8, 16),
    ("Van tracking", "Cobalt Freight", True, "Lost", 26500, 9, 11),
    ("Call centre seats", "Pinecrest Insurance", False, "Lost", 19000, 11, 21),
]

# Open follow-ups: [days from today, description, "deal" or "contact", deal name or contact name]
FOLLOW_UPS = [
    (-6, "Send revised quote", "deal", "Claims workflow"),
    (-4, "Call back about budget sign-off", "contact", "Hannah Price"),
    (-2, "Chase signed order form", "deal", "Clinic network upgrade"),
    (0, "Book demo for the finance team", "contact", "Nina Kowalski"),
    (0, "Confirm delivery dates", "deal", "Freight API licence"),
    (2, "Share case study", "contact", "Tomás Rivera"),
    (3, "Prepare negotiation pack", "deal", "Group-wide CRM rollout"),
    (5, "Check site survey results", "deal", "Line automation phase 2"),
    (8, "Intro call with new IT lead", "contact", "Chloe Martin"),
    (12, "Renewal reminder", "deal", "Support renewal 2027"),
]

# The latest entries, as the dashboard's recent activity shows them:
# [days ago, time, type, description or (from, to), "deal" or "contact", name]
RECENT = [
    (0, "10:42", "stage_change", ("Proposal", "Negotiation"), "deal", "Quarry telemetry"),
    (0, "09:15", "call", "Agreed scope for phase 1, pricing next week.", "contact", "Ruth Ellison"),
    (1, "16:30", "email", "Sent proposal v2 with a three-year option.", "deal", "POS hardware refresh"),
    (1, "11:05", "stage_change", ("Qualified", "Proposal"), "deal", "Print fleet lease"),
    (2, "14:20", "note", "Budget approved for Q1, decision by end of January.", "deal", "Fleet telematics"),
    (3, "17:45", "call", "Legal are reviewing the licence terms.", "deal", "Freight API licence"),
    (4, "13:10", "email", "Introduced us to their operations director.", "contact", "Mara Lindqvist"),
    (6, "10:20", "note", "Prefers quarterly invoicing.", "contact", "Isabel Fry"),
]

DESCRIPTIONS = {
    "note": [
        "Decision maker is the finance director.",
        "Budget is set in January for the whole year.",
        "Competitor quoted lower but with a longer lead time.",
        "Wants references from a customer in the same industry.",
        "Asked for a pilot at one site before a full rollout.",
        "Existing contract with their current supplier ends in spring.",
        "IT team is small, so they want a managed service.",
        "Prefers to talk by phone rather than email.",
        "Sustainability report matters to their board.",
        "Purchase orders need two signatures.",
        "Met at the trade fair, interested in a demo.",
        "Reorganisation under way, timing may slip.",
    ],
    "call": [
        "Walked through the pricing options.",
        "Discussed timeline and the people involved.",
        "Answered questions about support hours.",
        "Agreed next steps for the technical review.",
        "Checked in after the demo, positive feedback.",
        "Talked about volumes for next year.",
        "Clarified the scope of the first phase.",
        "Left a voicemail, will try again next week.",
        "Introductory call, sent a short overview after.",
        "Reviewed the draft contract together.",
    ],
    "email": [
        "Sent the product overview and price list.",
        "Shared two customer case studies.",
        "Followed up on the open questions from the call.",
        "Sent the meeting notes and agreed actions.",
        "Confirmed the date for the on-site visit.",
        "Sent the updated quote.",
        "Shared the implementation plan.",
        "Replied to their security questionnaire.",
        "Thanked them for the meeting.",
        "Sent the contract for review.",
    ],
}

TARGET_ACTIVITIES = 200


def _date_in_month(today: date, months_back: int, day: int) -> date:
    first = month_start(today, months_back)
    last_day = calendar.monthrange(first.year, first.month)[1]
    chosen = first.replace(day=min(day, last_day))
    return min(chosen, today)


def _at(day: date, clock: str, now: datetime) -> datetime:
    hours, minutes = (int(x) for x in clock.split(":"))
    moment = datetime.combine(day, time(hours, minutes))
    if moment > now:  # Today's entries stay in the past, whatever time the seed runs
        moment = max(datetime.combine(day, time(0, 0)), now - timedelta(minutes=5))
    return moment


def _working_time(rng: random.Random, day: date, now: datetime) -> datetime:
    return _at(day, f"{rng.randint(8, 17)}:{rng.choice([0, 5, 10, 15, 20, 30, 40, 45, 50])}", now)


def _slug(name: str) -> str:
    return "".join(ch for ch in name.lower().replace("&", "and") if ch.isalnum())


def seed() -> None:
    """Brings the tables up to date, then empties them and fills them with the sample data."""
    db.migrate()
    with db.get_engine().begin() as conn:
        _fill(conn)
        _mark_loaded(conn)


def load_sample_data_once() -> None:
    """Loads the sample data the first time the app starts on a new database, and never again (concern 24).

    A database that already has records, such as a local file from before this rule, is only marked as loaded.
    """
    with db.get_engine().begin() as conn:
        if conn.scalar(select(app_state.c.value).where(app_state.c.key == LOADED)) is not None:
            return
        if not any(conn.scalar(select(exists().select_from(table))) for table in RECORD_TABLES):
            _fill(conn)
        _mark_loaded(conn)


def _mark_loaded(conn: Connection) -> None:
    conn.execute(delete(app_state).where(app_state.c.key == LOADED))
    conn.execute(insert(app_state).values(key=LOADED, value=datetime.now().replace(microsecond=0).isoformat()))


def _fill(conn: Connection) -> None:
    """Empties the record tables and fills them with the sample data, which has nobody as who added it."""
    rng = random.Random(2026)
    today = date.today()
    now = datetime.now().replace(second=0, microsecond=0)
    for table in RECORD_TABLES:
        conn.execute(delete(table))
    org_ids = _insert_organizations(conn)
    contact_ids = _insert_contacts(conn, rng, _people(rng), org_ids)
    deal_facts = _insert_deals(conn, today, org_ids, contact_ids)
    rows = _activities(rng, today, now, contact_ids, deal_facts)
    stamp = {"created_at": now, "updated_at": now}
    conn.execute(insert(activities), [{**row, **stamp} for row in rows])


def _insert_organizations(conn: Connection) -> dict[str, int]:
    """Returns each organization's id by name."""
    org_ids: dict[str, int] = {}
    for name, industry, _ in ORGANIZATIONS:
        first_word = name.split()[0].lower().replace("&", "")
        org_ids[name] = db.insert_row(
            conn,
            organizations,
            name=name,
            website=f"https://{_slug(first_word)}.example",
            industry=industry,
            notes=NOTES.get(name),
        )
    return org_ids


def _people(rng: random.Random) -> list[dict]:
    """The main contacts first, then the rest of each organization, then a few on their own, all named."""
    people = _members(rng)
    for _ in range(75 - len(people)):
        people.append({"name": None, "job_title": rng.choice(JOB_TITLES), "status": None, "main": False, "org": None})
    _name_the_others(rng, people)
    return people


def _members(rng: random.Random) -> list[dict]:
    """Each organization's people. Only the main contacts have a name and status yet."""
    won_orgs = {org for _, org, has_contact, stage, *_ in CLOSED_DEALS if stage == "Won" and has_contact}
    people: list[dict] = []
    for org, _, size in ORGANIZATIONS:
        members = []
        if org in MAIN_CONTACTS:
            name, title = MAIN_CONTACTS[org]
            status = "Customer" if org in won_orgs else "Qualified"
            members.append({"name": name, "job_title": title, "status": status, "main": True})
        while len(members) < size:
            members.append({"name": None, "job_title": rng.choice(JOB_TITLES), "status": None, "main": False})
        for member in members:
            member["org"] = org
        people.extend(members)
    return people


def _name_the_others(rng: random.Random, people: list[dict]) -> None:
    """Gives everyone but the main contacts a status, to reach the spec's totals, and a name nobody else has."""
    used_names = {name for name, _ in MAIN_CONTACTS.values()}
    others = [p for p in people if p["status"] is None]
    customers_left = 25 - sum(1 for p in people if p["status"] == "Customer")
    qualified_left = 20 - sum(1 for p in people if p["status"] == "Qualified")
    statuses = ["Customer"] * customers_left + ["Qualified"] * qualified_left
    statuses += ["Lead"] * (len(others) - len(statuses))
    rng.shuffle(statuses)
    for person, status in zip(others, statuses):
        person["status"] = status
        while person["name"] is None or person["name"] in used_names:
            person["name"] = f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}"
        used_names.add(person["name"])


def _insert_contacts(
    conn: Connection, rng: random.Random, people: list[dict], org_ids: dict[str, int]
) -> dict[str, int]:
    """Returns each contact's id by name."""
    contact_ids: dict[str, int] = {}
    for person in people:
        first, last = person["name"].lower().split(" ", 1)
        domain = f"{_slug(person['org'].split()[0])}.example" if person["org"] else "mail.example"
        contact_ids[person["name"]] = db.insert_row(
            conn,
            contacts,
            name=person["name"],
            email=f"{_slug(first)}.{_slug(last)}@{domain}",
            phone=f"+49 {rng.randint(30, 89)} {rng.randint(100, 999)} {rng.randint(1000, 9999)}",
            job_title=person["job_title"],
            organization_id=org_ids[person["org"]] if person["org"] else None,
            status=person["status"],
        )
    return contact_ids


def _insert_deals(conn: Connection, today: date, org_ids: dict[str, int], contact_ids: dict[str, int]) -> list[dict]:
    """Inserts the open deals, then the closed ones, each at the bottom of its column.

    Returns each deal's name, id, stage and close date, in that order.
    """
    positions = {stage: 0 for stage in STAGES}
    facts: list[dict] = []

    def add_deal(name, org, has_contact, stage, value, close, probability):
        deal_id = db.insert_row(
            conn,
            deals,
            name=name,
            organization_id=org_ids[org],
            contact_id=contact_ids[MAIN_CONTACTS[org][0]] if has_contact else None,
            stage=stage,
            value=value,
            probability=probability,
            close_date=close,
            position=positions[stage],
        )
        positions[stage] += 1
        facts.append({"name": name, "id": deal_id, "stage": stage, "close": close})

    for name, org, has_contact, stage, value, days, *typed in OPEN_DEALS:
        close = today + timedelta(days=days)
        add_deal(name, org, has_contact, stage, value, close, typed[0] if typed else PROBABILITY[stage])
    for name, org, has_contact, stage, value, months_back, day in CLOSED_DEALS:
        add_deal(name, org, has_contact, stage, value, _date_in_month(today, months_back, day), PROBABILITY[stage])
    return facts


def _activities(
    rng: random.Random, today: date, now: datetime, contact_ids: dict[str, int], deal_facts: list[dict]
) -> list[dict]:
    """The recent entries and follow-ups from the spec, stage changes, then filler up to about 200 entries."""
    deal_ids = {fact["name"]: fact["id"] for fact in deal_facts}

    def target(kind: str, name: str) -> dict[str, int]:
        return {"deal_id": deal_ids[name]} if kind == "deal" else {"contact_id": contact_ids[name]}

    rows = _recent(today, now, target)
    rows += _follow_ups(rng, today, now, target)
    rows += _stage_changes(rng, today, now, deal_facts)
    contact_id_list = list(contact_ids.values())
    rows += [_past_activity(rng, today, now, deal_facts, contact_id_list) for _ in range(TARGET_ACTIVITIES - len(rows))]
    return rows


def _entry(moment: datetime, kind: str, *, contact_id=None, deal_id=None, description="", **extra) -> dict:
    return {
        "type": kind,
        "contact_id": contact_id,
        "deal_id": deal_id,
        "description": description,
        "occurred_at": moment,
        "follow_up_date": extra.get("follow_up_date"),
        "done": extra.get("done", False),
        "from_stage": extra.get("from_stage"),
        "to_stage": extra.get("to_stage"),
    }


Target = Callable[[str, str], dict[str, int]]


def _recent(today: date, now: datetime, target: Target) -> list[dict]:
    rows = []
    for days_ago, clock, kind, text, on, name in RECENT:
        moment = _at(today - timedelta(days=days_ago), clock, now)
        if kind == "stage_change":
            rows.append(_entry(moment, kind, from_stage=text[0], to_stage=text[1], **target(on, name)))
        else:
            rows.append(_entry(moment, kind, description=text, **target(on, name)))
    return rows


def _follow_ups(rng: random.Random, today: date, now: datetime, target: Target) -> list[dict]:
    rows = []
    for days, text, on, name in FOLLOW_UPS:
        logged = today - timedelta(days=rng.randint(3, 14))
        rows.append(
            _entry(
                _working_time(rng, logged, now),
                rng.choice(["note", "call", "email"]),
                description=text,
                follow_up_date=today + timedelta(days=days),
                **target(on, name),
            )
        )
    return rows


def _stage_changes(rng: random.Random, today: date, now: datetime, deal_facts: list[dict]) -> list[dict]:
    """Each closed deal's last move, and earlier moves on most open deals."""
    recent_names = {name for *_, name in RECENT}
    rows = []
    for fact in deal_facts:
        stage = fact["stage"]
        if stage in ("Won", "Lost"):
            from_stage = "Negotiation" if stage == "Won" else rng.choice(["Qualified", "Proposal", "Negotiation"])
            moment = _working_time(rng, fact["close"], now)
        elif stage != "New" and fact["name"] not in recent_names and rng.random() < 0.6:
            from_stage = STAGES[STAGES.index(stage) - 1]
            moment = _working_time(rng, today - timedelta(days=rng.randint(7, 40)), now)
        else:
            continue
        rows.append(_entry(moment, "stage_change", deal_id=fact["id"], from_stage=from_stage, to_stage=stage))
    return rows


def _past_activity(
    rng: random.Random, today: date, now: datetime, deal_facts: list[dict], contact_ids: list[int]
) -> dict:
    """A note, call or email on a random deal or contact, sometimes with a follow-up that was done."""
    kind = rng.choice(["note", "call", "call", "email", "email"])
    if rng.random() < 0.5:
        fact = rng.choice(deal_facts)
        last = fact["close"] if fact["stage"] in ("Won", "Lost") else today - timedelta(days=1)
        last = min(last, today - timedelta(days=1))
        day = last - timedelta(days=rng.randint(0, 75))
        where = {"deal_id": fact["id"]}
    else:
        day = today - timedelta(days=rng.randint(7, 360))
        where = {"contact_id": rng.choice(contact_ids)}
    follow_up = {}
    if rng.random() < 0.15:
        follow_up = {"follow_up_date": day + timedelta(days=rng.randint(2, 10)), "done": True}
        if follow_up["follow_up_date"] >= today:
            follow_up = {}
    return _entry(_working_time(rng, day, now), kind, description=rng.choice(DESCRIPTIONS[kind]), **where, **follow_up)


def _confirmed(database_url: str) -> bool:
    host = make_url(database_url).host
    print(
        f"This deletes every organization, contact, deal and activity in Supabase ({host}) and loads the sample data."
    )
    return input("Type yes to go ahead: ").strip() == "yes"


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Resets the local database to the sample data.")
    parser.add_argument("--supabase", action="store_true", help="reset Supabase instead, after asking")
    args = parser.parse_args(argv)
    if args.supabase:
        settings = supabase_settings()
        if not _confirmed(settings.database_url):
            print("Nothing changed.")
            return
        where = "Supabase"
    else:
        settings = local_settings()
        where = settings.database_url.removeprefix("sqlite:///")
    db.configure(settings.database_url)
    seed()
    print(f"Sample data loaded into {where}.")


if __name__ == "__main__":
    main()
