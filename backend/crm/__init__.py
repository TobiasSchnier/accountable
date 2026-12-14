"""The CRM: organizations, contacts, deals, activities and the dashboard."""

from fastapi import APIRouter

from backend.crm import activities, contacts, dashboard, deals, organizations

router = APIRouter()
for module in (organizations, contacts, deals, activities, dashboard):
    router.include_router(module.router)
