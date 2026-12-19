"""Request and response bodies, with the field rules from spec section 2."""

from datetime import date, datetime
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
)
from pydantic_core import PydanticCustomError

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Status = Literal["Lead", "Qualified", "Customer"]
LoggedType = Literal["note", "call", "email"]
ActivityType = Literal["note", "call", "email", "stage_change"]


class FieldErrors(Exception):
    """Bad input found after Pydantic's checks, such as a contact at the wrong organization. Becomes a 422."""

    def __init__(self, errors: dict[str, str]):
        super().__init__(errors)
        self.errors = errors


def _blank_to_none(value):
    if isinstance(value, str) and not value.strip():
        return None
    return value


def _trimmed(max_length: int) -> StringConstraints:
    """Strips surrounding spaces, then allows at most `max_length` characters."""
    return StringConstraints(strip_whitespace=True, max_length=max_length)


BLANK_IS_NONE = BeforeValidator(_blank_to_none)
WEBSITE_MAX_LENGTH = 500

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
OptionalText = Annotated[str | None, BLANK_IS_NONE]
OptionalShortText = Annotated[Annotated[str, _trimmed(120)] | None, BLANK_IS_NONE]
OptionalWebsite = Annotated[Annotated[str, _trimmed(WEBSITE_MAX_LENGTH)] | None, BLANK_IS_NONE]
OptionalPhone = Annotated[Annotated[str, _trimmed(60)] | None, BLANK_IS_NONE]
OptionalEmail = Annotated[EmailStr | None, BLANK_IS_NONE]
OptionalDate = Annotated[date | None, BLANK_IS_NONE]


class Input(BaseModel):
    model_config = ConfigDict(extra="ignore")


class Person(BaseModel):
    """Who added or changed a record. Null for the sample data."""

    id: str
    name: str
    initials: str


class Authored(BaseModel):
    created_at: datetime
    created_by: Person | None
    updated_at: datetime
    updated_by: Person | None


# Organizations


class OrganizationIn(Input):
    name: Name
    website: OptionalWebsite = None
    industry: OptionalShortText = None
    notes: OptionalText = None

    @field_validator("website")
    @classmethod
    def add_scheme(cls, value: str | None) -> str | None:
        """Adds https:// when no scheme is typed, and allows only http and https, since it's shown as a link."""
        if not value:
            return value
        if "://" not in value:
            value = f"https://{value}"
        if urlsplit(value).scheme.lower() not in ("http", "https"):
            raise PydanticCustomError("url_scheme", "Enter a web address starting with http:// or https://.")
        # Checked again here, since the added https:// counts too.
        if len(value) > WEBSITE_MAX_LENGTH:
            raise PydanticCustomError("url_too_long", f"Use {WEBSITE_MAX_LENGTH} characters or fewer.")
        return value


class OrganizationRow(Authored):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None


class OrganizationListItem(OrganizationRow):
    contact_count: int
    open_deal_count: int
    open_value: int


class OrganizationContact(BaseModel):
    id: int
    name: str
    job_title: str | None
    status: Status


class OrganizationDeal(BaseModel):
    id: int
    name: str
    stage: Stage
    value: int
    probability: int
    close_date: date | None
    is_late: bool


class OrganizationDetail(OrganizationRow):
    contacts: list[OrganizationContact]
    deals: list[OrganizationDeal]


class OrganizationDeletePreview(BaseModel):
    contacts: int
    deals: int
    activities: int


# Contacts


class ContactIn(Input):
    name: Name
    email: OptionalEmail = None
    phone: OptionalPhone = None
    job_title: OptionalShortText = None
    organization_id: int | None = None
    status: Status = "Lead"


class ContactRow(Authored):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status


class ContactDeal(OrganizationDeal):
    organization_name: str


class ContactDetail(ContactRow):
    deals: list[ContactDeal]


class ContactDeletePreview(BaseModel):
    activities: int
    deals: int


# Deals


class DealIn(Input):
    name: Name
    organization_id: int
    contact_id: int | None = None
    stage: Stage = "New"
    value: Annotated[int, Field(ge=0)]
    probability: Annotated[int | None, Field(ge=0, le=100)] = None
    close_date: OptionalDate = None


class DealRow(Authored):
    id: int
    name: str
    organization_id: int
    organization_name: str
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    value: int
    probability: int
    close_date: date | None
    position: int
    is_late: bool
    expected_revenue: float


class DealDeletePreview(BaseModel):
    activities: int


class MoveIn(Input):
    stage: Stage
    index: Annotated[int, Field(ge=0)]


class MoveOut(BaseModel):
    deal: DealRow
    column: list[int]


# Activities


class ActivityIn(Input):
    type: LoggedType
    contact_id: int | None = None
    deal_id: int | None = None
    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
    occurred_at: datetime | None = None
    follow_up_date: OptionalDate = None
    done: bool = False


class ActivityUpdate(Input):
    type: LoggedType
    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
    occurred_at: datetime
    follow_up_date: OptionalDate = None
    done: bool = False


class DonePatch(Input):
    done: bool


class ActivityRow(Authored):
    id: int
    type: ActivityType
    contact_id: int | None
    deal_id: int | None
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    from_stage: Stage | None
    to_stage: Stage | None


class TimelineEntry(ActivityRow):
    """An activity with the names of what it belongs to, for timelines and the dashboard."""

    contact_name: str | None
    deal_name: str | None


# Dashboard


class StageFigures(BaseModel):
    stage: Stage
    count: int
    value: int
    expected: float


class OpenPipeline(BaseModel):
    value: int
    count: int
    late_count: int
    expected: float
    by_stage: list[StageFigures]


class WonFigures(BaseModel):
    revenue: int
    count: int
    lost_count: int
    win_rate: int | None


class MonthFigures(BaseModel):
    month: date
    revenue: int
    won: int
    lost: int


class FunnelStage(BaseModel):
    stage: Stage
    count: int
    value: int
    share: int | None


class FollowUps(BaseModel):
    overdue: list[TimelineEntry]
    today: list[TimelineEntry]
    upcoming: list[TimelineEntry]


class Dashboard(BaseModel):
    today: date
    open: OpenPipeline
    won: WonFigures
    months: list[MonthFigures]
    funnel: list[FunnelStage]
    follow_ups: FollowUps
    recent: list[TimelineEntry]
