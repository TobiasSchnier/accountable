# Spec: dashboard

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. The definitions the figures use (open, late, expected revenue, follow-ups) are in [deals.md](deals.md#record) and [activities.md](activities.md#rules), and the stage colors in [visual-design.md](visual-design.md#colors).

## Decisions

2. **How far a lost deal got.** A deal records only its current stage, so a deal lost at Negotiation looks the same as one lost at New. *Decision:* it isn't recorded. The funnel counts each open or won deal at its current stage and every stage before it, and leaves lost deals out. Stage-change entries keep their from and to stages only to show "Moved from Proposal to Negotiation".
13. **Which follow-ups the dashboard shows.** *Decision:* every follow-up not yet done, in three groups (Overdue, Today and Upcoming), sorted by date in a panel that scrolls. The panel's heading shows how many are overdue.

## Screen

The figures cover the whole team's records, the same for everyone signed in. They are worked out by the backend from the data, using the definitions in the records' area files ([deals.md](deals.md#record), [activities.md](activities.md)). "Last 12 months" means the current month and the 11 before it, by close date.

The layout follows the mockup ([visual-design.md](visual-design.md#chosen-design)): a main column on the left and a rail on the right, 372 px wide, holding follow-ups and recent activity.

1. **Four figures in one strip,** one panel split into four, each with a small visual under its figure:
   - Open pipeline: total value of open deals, how many there are and how many are late, over a bar split by open stage
   - Expected revenue: the open deals' expected revenue, over a bar showing its share of the open pipeline
   - Won, last 12 months: revenue, and the number of deals, with a sparkline of revenue by month
   - Win rate, last 12 months: won ÷ (won + lost), by count, over a bar split into won and lost
2. **Revenue won** (line chart): revenue won per month over the last 12 months, as a Sea Green line with a light fill under it. Above the chart, this month's revenue so far and last month's. The tooltip shows the month, the revenue and the number of deals.
3. **Pipeline funnel** (the pipeline visual), across the main column: a funnel that flows left to right, as concern 2 describes, with one section per stage from New to Won in the stage colors. Each section's height follows the value of the open or won deals at that stage or beyond it. Above each section are the stage's name and number of deals, inside it the value, and below it that value as a share of the stage before. Click a stage to open the Pipeline.
4. **Deals won and lost** (bar chart), beside **Open pipeline by stage**:
   - The bar chart shows the number won and lost per month over the last 12 months, with the bars side by side in Sea Green and the Lost grey.
   - The list beside it shows each open stage with its number of deals, a bar for its value, its value and its expected revenue, and the open total below.
5. **Follow-ups,** at the top of the rail: the panel from concern 13, with everyone's follow-ups. Each row shows the date as a small day-and-month block, the description, the contact or deal as a link, and a round checkbox to mark it done. Overdue rows have a pale Raspberry background with the date block in Raspberry, and rows due today a pale Marigold background with the date block in Marigold.
6. **Recent activity,** below it in the rail: the 10 most recent entries of any kind as a timeline, with the contact or deal each one belongs to as a link, the date and time, and who added it. A stage change shows the two stages as colored badges.

Charts include axis labels, `€` on amount axes and month names such as "Dec 26", and hovering shows exact values.

## Look

From the chosen design in [visual-design.md](visual-design.md#chosen-design):

- **Dashboard:** as in [Screen](#screen), a main column with a rail on the right.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/dashboard` | Everything the dashboard shows, in one response |
