# Spec: contacts

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. What all records, tables and record pages share is in [shared.md](shared.md). A contact's timeline is in [activities.md](activities.md).

## Record

| Field | Type | Rules |
|---|---|---|
| name | text | Required, one field for the full name, up to 120 characters |
| email | text | Optional, checked as an email address if given |
| phone | text | Optional, free text |
| job_title | text | Optional |
| organization | link | Optional. Cleared when the organization is deleted |
| status | choice | Lead, Qualified or Customer. New contacts start as Lead |

## Deleting

- *Contact:* its own activities and follow-ups are deleted. Deals where they are the main contact stay, with no main contact.

## Table

| Table | Columns | Searched |
|---|---|---|
| Contacts | Name, Organization, Job title, Email, Phone, Status | name, organization, job title, email, phone |

- Contacts have a status filter above the table, a set of buttons labelled All, Lead, Qualified and Customer, each with its count. The filter and the search work together.

## Record page

- **Contact:** details, including a link to the organization, a list of deals where they are the main contact, and the timeline.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/contacts?status=` | List, with the organization's name |
| `POST`, `GET`, `PUT`, `DELETE /api/contacts[/{id}]` | As for organizations. `GET` includes the deals where they are the main contact |
| `GET /api/contacts/{id}/delete-preview` | Counts |
| `GET /api/contacts/{id}/timeline` | Timeline, by the rules |
