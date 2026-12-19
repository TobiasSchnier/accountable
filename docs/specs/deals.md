# Spec: deals

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. What all records, tables and record pages share is in [shared.md](shared.md). The Pipeline board and moving cards are in [pipeline.md](pipeline.md), and a deal's timeline in [activities.md](activities.md).

## Decisions

3. **Moving a deal out of Won or Lost, or creating one there.** *Decision:* a reopened deal loses its close date, takes the new stage's probability and gets a stage-change entry. A new expected close date can be entered in the form. A contact who became a customer stays a customer. A deal created straight into Won or Lost gets today as its close date unless another date is entered, and a deal created in Won makes its main contact a customer. No "moved" entry is added for a new deal.
4. **Stage and probability changed in the same save.** A new stage brings its own probability (rule 2), but someone might edit both fields in the form at once. *Decision:* if the probability field was changed in that save, the value typed in wins. If not, the new stage's usual probability applies. The close date works the same way: a date typed in that save wins over the stage rule, though a won or lost deal can't be left without one. A change counts as typed when the value saved differs from the stored one.
6. **Which contacts can be a deal's main contact.** *Decision:* only contacts at the deal's organization. If a deal is moved to another organization and its main contact doesn't belong there, the main contact is cleared, and the form says so before saving. If a contact later moves to another organization, the deals where they are main contact keep them.

## Record

| Field | Type | Rules |
|---|---|---|
| name | text | Required, up to 120 characters |
| organization | link | Required. Deleting the organization deletes the deal |
| main contact | link | Optional, a contact at the deal's organization. Cleared when the contact is deleted |
| stage | choice | New, Qualified, Proposal, Negotiation, Won or Lost |
| value | whole euros | Required, 0 or more |
| probability | percent | 0 to 100. Set from the stage, and can be changed by hand |
| close date | date | The expected close date while open, or the actual one once won or lost. Optional while open, and the new-deal form suggests a date a month ahead. Required once won or lost. Cleared when a deal is reopened (concern 3) |
| position | number | The card's place in its column. Not shown |

A deal is **open** when its stage is New, Qualified, Proposal or Negotiation. A deal is **late** when it is open and has a close date before today. An open deal with no close date shows "No close date" in muted text and is never late.

**Expected revenue** of a deal is its value times its probability. The total of a set of deals is the sum of theirs.

## Rules

**Stage changes.** These rules apply in the same way whether the stage changes on the board or in the deal's form. Rule 5, on card order, is in [pipeline.md](pipeline.md#rules).

1. Any change of stage adds a stage-change entry to the deal, such as "Moved from Proposal to Negotiation", dated now and added by the person who changed the stage. These entries can't be edited or deleted on their own.
2. The deal takes the new stage's usual probability: New 10%, Qualified 20%, Proposal 40%, Negotiation 60%, Won 100% and Lost 0%. The exception is concern 4.
3. Moving to Won or Lost sets the close date to today. It can be edited afterwards. Moving from Won or Lost back to an open stage clears the close date. Moving between open stages leaves it as it is. In the form, a close date typed in the same save wins (concern 4).
4. Moving to Won makes the main contact a Customer if they aren't one already. The contact then counts as last changed by the person who won the deal ([users.md](users.md#decisions), concern 17).

## Deleting

- *Deal:* its activities, follow-ups and stage-change entries are deleted.

## Table

| Table | Columns | Searched |
|---|---|---|
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | name, organization, main contact |

- In the Deals table, a late deal's close date is in the Raspberry text color with a small "Late" badge.

## Record page

- **Deal:** details, including a stage badge, expected revenue and a Late badge when it's late, and the timeline.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/deals` | List, with names of the organization and the main contact, and `is_late` |
| `POST`, `GET`, `PUT`, `DELETE /api/deals[/{id}]` | As above. `PUT` applies the stage rules |
| `GET /api/deals/{id}/delete-preview` | Counts |
| `GET /api/deals/{id}/timeline` | Timeline |

Moving a card (`POST /api/deals/{id}/move`) is in [pipeline.md](pipeline.md#api).
