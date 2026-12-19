# Spec: organizations

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. What all records, tables and record pages share is in [shared.md](shared.md).

## Record

| Field | Type | Rules |
|---|---|---|
| name | text | Required, up to 120 characters |
| website | text | Optional. Shown as a link. `https://` is added if no scheme is typed |
| industry | text | Optional. A text field that suggests the industries already in use |
| notes | long text | Optional |

## Deleting

- *Organization:* its contacts stay, with no organization. Its deals are deleted, along with their activities.

## Table

| Table | Columns | Searched |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Open deals (count), Open value | name, industry, website |

## Record page

- **Organization:** a details panel, then a Contacts panel (name, job title, status, with the job titles lined up whatever the status) and a Deals panel (name, stage, value, close date). Each row links to its record. Both panels have an add button that fills in the organization.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/organizations` | List, each with contact count, open deal count and open value |
| `POST /api/organizations` | Create |
| `GET /api/organizations/{id}` | One organization, with its contacts and deals |
| `PUT /api/organizations/{id}` | Update |
| `GET /api/organizations/{id}/delete-preview` | Counts for the delete dialog |
| `DELETE /api/organizations/{id}` | Delete, by the rules |
| `GET /api/industries` | The industries already in use, for suggestions |
