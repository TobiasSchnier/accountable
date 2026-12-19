# Spec: activities

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. Activities are logged on contacts ([contacts.md](contacts.md)) and deals ([deals.md](deals.md)), and the dashboard shows follow-ups and recent activity ([dashboard.md](dashboard.md)).

## Decisions

5. **Deal activities on the main contact's timeline.** If the main contact of a deal changes, the deal's activities could stay with the old contact or move to the new one. *Decision:* the timeline is worked out when it's shown, so the activities follow whoever is the main contact now. Deleting a contact doesn't delete activities on deals, because those belong to the deal.

## Record

| Field | Type | Rules |
|---|---|---|
| type | choice | Note, Call or Email. Stage changes are a fourth type that only the app creates |
| contact or deal | link | Exactly one of the two. Set by where the activity is logged and can't be changed |
| description | long text | Required for notes, calls and emails |
| occurred at | date and time | Required. Defaults to now |
| follow-up date | date | Optional |
| done | yes or no | Only meaningful with a follow-up date. Starts as no |
| from stage, to stage | choice | Stage changes only |

## Deleting

- *Activity:* deletes only itself.

## Rules

**Timelines.** Newest first. The timeline holds:

- a contact's activities, plus every activity and stage change on deals where they are the main contact now, each labelled with the deal's name
- a deal's activities and stage changes

**Follow-ups.** An activity with a follow-up date that isn't done is a follow-up. It is overdue when its date is before today. It can be marked done from the dashboard or a timeline, by anyone signed in, and marking it done can be undone from the timeline.

## Screen

**Timeline:** at the top, a "Log activity" bar with three buttons for Note, Call and Email. It opens a short form with the description, when it happened (defaults to now) and an optional follow-up date. Below it come the entries, newest first. Each shows an icon for its type, the description, the date and time, who added it ([users.md](users.md#who-added-and-changed-a-record)), and for a contact the deal it came from. Follow-ups show their date and a checkbox, and turn to the Raspberry text color when overdue. Stage changes are drawn as a slimmer line with the two stage badges. Activities can be edited and deleted from a menu on each entry.

## API

| Method and path | Purpose |
|---|---|
| `POST /api/activities` | Log a note, call or email on a contact or a deal |
| `PUT`, `DELETE /api/activities/{id}` | Edit or delete one. Stage changes are refused |
| `PATCH /api/activities/{id}` | `{done}`: mark a follow-up done or not done |

The timelines are read through `GET /api/contacts/{id}/timeline` ([contacts.md](contacts.md#api)) and `GET /api/deals/{id}/timeline` ([deals.md](deals.md#api)).
