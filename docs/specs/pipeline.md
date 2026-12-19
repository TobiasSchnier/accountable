# Spec: pipeline

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. The deal record and stage-change rules 1 to 4 are in [deals.md](deals.md), and the stage colors in [visual-design.md](visual-design.md#colors).

## Rules

The last of the stage-change rules (rules 1 to 4 are in [deals.md](deals.md#rules)):

5. A card dropped in a column takes the place where it was dropped. The other cards in that column, and in the column it left, keep their order. If someone else has changed the column meanwhile, the card takes its place in the column as it is now ([shared.md](shared.md#decisions), concern 20).

## Screen

- There are six columns, one per stage, in order. Each column header shows the stage name, the number of deals, the total value and the expected revenue.
- Above the board, a summary shows the open deals' total value and expected revenue, and the number of open deals.
- A card shows the deal name, the organization, the value, the close date and the probability, plus the main contact's name if there is one. A late card has a pale Raspberry background and a "Late" badge, so it stands out without a border.
- Drag a card to any place in any column, including higher or lower in its own column. The drop is drawn straight away, the totals update immediately, and the change is saved in the background. If saving fails, the card goes back and an error message says so. While dragging, a card moves to another column only when the pointer is inside that column, and the board scrolls sideways only when the pointer is near its edge.
- Each column has an "Add deal" button at the bottom, which opens the deal form with that stage already chosen. The new card goes to the bottom of the column.
- Click a card, without dragging it, to open the deal.
- Cards can also be moved with the keyboard, using the drag-and-drop library's keyboard support.

## Look

From the chosen design in [visual-design.md](visual-design.md#chosen-design):

- **Pipeline:** the board totals sit at the top right, beside "New deal". Each column is tinted in its stage's color (Lost in grey). Its header shows the stage name, the number of deals in a pill in the panel color, the total value and the expected revenue.
- **Cards:** in the panel color, showing the organization, the deal name, the value, a thin bar for the probability, the close date and the probability. A late card is pale Raspberry with a "Late" flag in place of the probability, and an open deal with no close date shows "No close date". The app's cards also show the main contact's name, which the mockup leaves out.
- **Dragging:** a grey space shows where the card will land, the totals change at once, and a short message confirms a change of stage.

## API

| Method and path | Purpose |
|---|---|
| `POST /api/deals/{id}/move` | `{stage, index}`: moves the card to a place in a column and applies the stage rules if the stage changed. Returns the deal and its column's new order |

Positions are whole numbers within a column. A move renumbers the cards in the columns it touches, which is cheap with a few hundred deals.
