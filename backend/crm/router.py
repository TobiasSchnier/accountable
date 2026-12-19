"""Every CRM route, under one router."""

from fastapi import APIRouter

from backend.crm import activities, contacts, dashboard, deals, organizations, search

router = APIRouter()
for module in (organizations, contacts, deals, activities, dashboard, search):
    router.include_router(module.router)
