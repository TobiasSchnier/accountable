# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, what it does, and how it behaves, looks and is built. It is the reference for the whole product. This file is its summary and index. The detail lives in one file per product area in `docs/specs/`, listed under [Areas](#areas). A change describes itself in `docs/changes/<branch name>/` and updates the area files it affects, and this summary when the summary changes, on its branch, so the spec always describes the product as merged. The brand skill (`.claude/skills/brand`) decides how it looks. The stack is in `docs/TECH_STACK.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

- **Who uses it:** one salesperson, every day, on their own computer, with up to a few hundred organizations, contacts and deals. No other systems are involved.
- **Five sections:** the Dashboard (the landing page, showing how sales are going at a glance), Organizations, Contacts, Deals and the Pipeline board. Each one's area file describes it.
- **Four kinds of record:** organizations, contacts (leads, qualified contacts and customers), deals and activities. Each one's area file describes it.
- **Sample data:** realistic sample data, so every screen looks alive the first time it starts ([sample data](specs/sample-data.md)).
- **Running it:** it runs locally with one documented command, on Mac, Linux and Windows, and needs no internet connection. It works in Google Chrome on a laptop or desktop screen. Every change is kept across a refresh and a restart, and one documented command resets the data to the sample data.
- **Look:** a light mode and a dark mode, following Accountable's brand guidelines, which take priority over any general design guidance. Light mode is the default, and a switch at the bottom of the sidebar changes mode on every page. Amounts are in euros (€), and dates are written day first, such as 13.12.2026.

## Areas

| File | What it covers |
|---|---|
| [specs/shared.md](specs/shared.md) | What every area shares: ids and timestamps, deleting and its dialog, the layout and sidebar, tables and forms, record pages, and "today" |
| [specs/organizations.md](specs/organizations.md) | The organization record, its delete rule, the Organizations table, the organization page and its API |
| [specs/contacts.md](specs/contacts.md) | The contact record, its delete rule, the Contacts table and status filter, the contact page and its API |
| [specs/deals.md](specs/deals.md) | The deal record (open, late, expected revenue), the stage rules, its delete rule, the Deals table, the deal page and its API |
| [specs/pipeline.md](specs/pipeline.md) | The Pipeline board, its cards and dragging, card order and the move API |
| [specs/activities.md](specs/activities.md) | The activity record, timelines, follow-ups, logging activities and the activities API |
| [specs/dashboard.md](specs/dashboard.md) | The Dashboard: its figures, charts, panels, look and API |
| [specs/visual-design.md](specs/visual-design.md) | The chosen mockup, the sidebar and mode switch, fonts, colors, components, formats and tone |
| [specs/architecture.md](specs/architecture.md) | Backend, frontend, libraries, styling, commands and the API's conventions |
| [specs/sample-data.md](specs/sample-data.md) | The sample data and the seed script |
| [specs/quality.md](specs/quality.md) | Speed, persistence, offline, browser, accessibility, and the tests |

## Concerns and decisions

These questions came up while designing the product. The rest of this spec follows the decisions. Each one is kept, under its number, in the area it concerns:

| Concerns | File |
|---|---|
| 1, 7, 8, 10, 12, 14, 15 | [specs/visual-design.md](specs/visual-design.md) |
| 2, 13 | [specs/dashboard.md](specs/dashboard.md) |
| 3, 4, 6 | [specs/deals.md](specs/deals.md) |
| 5 | [specs/activities.md](specs/activities.md) |
| 9 | [specs/architecture.md](specs/architecture.md) |
| 11 | [specs/shared.md](specs/shared.md) |

## Section numbers

Code comments cite the spec by the section numbers it had before it was split into area files. They are now here:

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

Accountable is the five sections, the four kinds of record, the sample data and the commands described in this spec, for one salesperson using Chrome on a laptop or desktop. These are not part of it yet:

- sign-in, user accounts, several people sharing the same data, or a record of who did what
- making it available beyond the computer it runs on
- following the computer's own dark mode setting, or a layout for phones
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
- database migrations, since the tables are created when the database is new
- paging in tables, since a few hundred records of each kind load quickly
