# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, what it does, and how it behaves, looks and is built. It is the reference for the whole product. This file is its summary and index. The detail lives in one file per product area in `docs/specs/`, listed under [Areas](#areas). A change describes itself in `docs/changes/<branch name>/` and updates the area files it affects, and this summary when the summary changes, on its branch, so the spec always describes the product as merged. The brand skill (`.claude/skills/brand`) decides how it looks. The stack is in `docs/TECH_STACK.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads, so the team has no one place to share them. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next, and there's no quick way to find a record.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team, shared on the web: a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

- **Who uses it:** a small sales team, every day. Everyone signs in with their own email and password and works on the same organizations, contacts and deals, up to a few hundred of each. Each record shows who added it ([users and sign-in](specs/users.md)).
- **Other systems:** Supabase for sign-in and the database, and Render to run it ([deployment](specs/deployment.md)). Nothing else.
- **Five sections:** the Dashboard (the landing page, showing how sales are going at a glance), Organizations, Contacts, Deals and the Pipeline board. Each one's area file describes it. A top bar over every section holds a search box that finds any organization, contact or deal ([search](specs/search.md)), and a menu under your initials.
- **Four kinds of record:** organizations, contacts (leads, qualified contacts and customers), deals and activities. Each one's area file describes it.
- **Sample data:** realistic sample data, so every screen looks alive the first time it starts ([sample data](specs/sample-data.md)).
- **Running it:** the team uses it on the web, at its onrender.com address, which needs an internet connection. For development, one documented command runs it on one computer, on Mac, Linux and Windows, with a local database and a stand-in for sign-in, and no internet connection. It works in Google Chrome on a laptop or desktop screen. Every change is kept across a refresh and a restart, and one documented command resets the local data to the sample data.
- **Look:** a light mode and a dark mode, following Accountable's brand guidelines, which take priority over any general design guidance. The theme is chosen in the user menu: Light, Dark or System, which follows the device's setting. System is the default. Amounts are in euros (€), and dates are written day first, such as 13.12.2026.

## Areas

| File | What it covers |
|---|---|
| [specs/shared.md](specs/shared.md) | What every area shares: ids and timestamps, deleting and its dialog, the layout, sidebar and top bar, tables and forms, record pages, "today", and two people changing the same thing |
| [specs/users.md](specs/users.md) | People, the sign-in screen, the session and signing out, the user menu, who added and changed each record, the local stand-in for sign-in, and the token check on the API |
| [specs/search.md](specs/search.md) | The search box in the top bar and its API |
| [specs/organizations.md](specs/organizations.md) | The organization record, its delete rule, the Organizations table, the organization page and its API |
| [specs/contacts.md](specs/contacts.md) | The contact record, its delete rule, the Contacts table and status filter, the contact page and its API |
| [specs/deals.md](specs/deals.md) | The deal record (open, late, expected revenue), the stage rules, its delete rule, the Deals table, the deal page and its API |
| [specs/pipeline.md](specs/pipeline.md) | The Pipeline board, its cards and dragging, card order and the move API |
| [specs/activities.md](specs/activities.md) | The activity record, timelines, follow-ups, logging activities and the activities API |
| [specs/dashboard.md](specs/dashboard.md) | The Dashboard: its figures, charts, panels, look and API |
| [specs/visual-design.md](specs/visual-design.md) | The chosen mockup, the sidebar, the top bar, search results, the user menu and the sign-in screen, fonts, colors, components, formats and tone |
| [specs/architecture.md](specs/architecture.md) | Backend, frontend, libraries, styling, commands and the API's conventions |
| [specs/deployment.md](specs/deployment.md) | The three ways to run it, the settings, Render, Supabase and the migrations |
| [specs/sample-data.md](specs/sample-data.md) | The sample data and the seed script |
| [specs/quality.md](specs/quality.md) | Speed, persistence, internet, browser, accessibility, security, and the tests |

## Concerns and decisions

These questions came up while designing the product. The rest of this spec follows the decisions. Each one is kept, under its number, in the area it concerns:

| Concerns | File |
|---|---|
| 1, 7, 8, 10, 12, 14, 15 | [specs/visual-design.md](specs/visual-design.md) |
| 2, 13 | [specs/dashboard.md](specs/dashboard.md) |
| 3, 4, 6 | [specs/deals.md](specs/deals.md) |
| 5 | [specs/activities.md](specs/activities.md) |
| 9 | [specs/architecture.md](specs/architecture.md) |
| 11, 20 | [specs/shared.md](specs/shared.md) |
| 16, 17, 18, 19 | [specs/users.md](specs/users.md) |
| 21 | [specs/search.md](specs/search.md) |
| 22, 23 | [specs/deployment.md](specs/deployment.md) |
| 24 | [specs/sample-data.md](specs/sample-data.md) |

## Section numbers

Code comments cite the spec by the section numbers it had before it was split into area files. They are now here. Users, search and deployment came after the split and have no section number:

| Cited as | Now in |
|---|---|
| Section 1, Scope | [Scope](#scope), below |
| Section 2, Records | The Record part of [organizations.md](specs/organizations.md), [contacts.md](specs/contacts.md), [deals.md](specs/deals.md) and [activities.md](specs/activities.md), with ids and timestamps in [shared.md](specs/shared.md) |
| Section 3, Rules | Stage-change rules 1 to 4 in [deals.md](specs/deals.md) and rule 5 in [pipeline.md](specs/pipeline.md). Deleting in [shared.md](specs/shared.md) and the Deleting part of each record's area file. Timelines and follow-ups in [activities.md](specs/activities.md) |
| Section 4, Screens | Layout, tables and record pages in [shared.md](specs/shared.md), and each section's screen in its area file |
| Section 5, Visual design | [visual-design.md](specs/visual-design.md), with the look of the Dashboard and the Pipeline in their area files |
| Section 6, Architecture | [architecture.md](specs/architecture.md), with each area's endpoints in its area file |
| Section 7, Sample data | [sample-data.md](specs/sample-data.md) |
| Sections 8 and 9, Quality and Tests | [quality.md](specs/quality.md) |

## Scope

Accountable is the five sections, the four kinds of record, sign-in, search, the sample data and the commands described in this spec, for a small team using Chrome on a laptop or desktop. These are not part of it yet:

- roles and permissions, since everyone signed in can do everything
- more than one team or company in one Accountable
- a sign-up page or a screen for managing people, since people are added in Supabase's dashboard
- signing in with Google or magic links, or resetting a password
- a history of changes, beyond who added each record and who last changed it
- seeing other people's changes the moment they happen (concern 20)
- moving the data in a local SQLite file to Supabase
- a layout for phones
- browsers other than Google Chrome
- AI features
- email, calendar or phone integrations
- currencies other than the euro
- reports beyond the dashboard
- tags or custom fields
- changing the pipeline stages
- importing or exporting data
- a timeline on an organization's page, which shows only its contacts and deals
- archiving or undo, so deleting is final once confirmed
- paging in tables, since a few hundred records of each kind load quickly
