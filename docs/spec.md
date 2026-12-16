# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, what it does, and how it behaves, looks and is built. It is the reference for the whole product. A change describes itself in `docs/changes/<branch name>/` and updates this spec on its branch, so the spec always describes the product as merged. The brand skill (`.claude/skills/brand`) decides how it looks. The stack is in `docs/TECH_STACK.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

- **Who uses it:** one salesperson, every day, on their own computer, with up to a few hundred organizations, contacts and deals. No other systems are involved.
- **Five sections:** the Dashboard (the landing page, showing how sales are going at a glance), Organizations, Contacts, Deals and the Pipeline board. Section 4 describes each one.
- **Four kinds of record:** organizations, contacts (leads, qualified contacts and customers), deals and activities. Section 2 describes each one.
- **Sample data:** realistic sample data, so every screen looks alive the first time it starts (section 7).
- **Running it:** it runs locally with one documented command, on Mac, Linux and Windows, and needs no internet connection. It works in Google Chrome on a laptop or desktop screen. Every change is kept across a refresh and a restart, and one documented command resets the data to the sample data.
- **Look:** a light mode and a dark mode, following Accountable's brand guidelines, which take priority over any general design guidance. Light mode is the default, and a switch at the bottom of the sidebar changes mode on every page. Amounts are in euros (€), and dates are written day first, such as 13.12.2026.

## Concerns and decisions

These questions came up while designing the product. The rest of this spec follows the decisions.

1. **Six stages, five brand colors.** The brand gives three colors for things side by side, then a fourth and a fifth. The pipeline has six stages, and Raspberry already means "alert" (late deals, overdue follow-ups). *Decision:* the four open stages use a ramp of Cerulean from light to full, because they are steps in order. Won is Sea Green, Lost is a neutral grey taken from Midnight, and Raspberry is kept for alerts only.
2. **How far a lost deal got.** A deal records only its current stage, so a deal lost at Negotiation looks the same as one lost at New. *Decision:* it isn't recorded. The funnel counts each open or won deal at its current stage and every stage before it, and leaves lost deals out. Stage-change entries keep their from and to stages only to show "Moved from Proposal to Negotiation".
3. **Moving a deal out of Won or Lost, or creating one there.** *Decision:* a reopened deal loses its close date, takes the new stage's probability and gets a stage-change entry. A new expected close date can be entered in the form. A contact who became a customer stays a customer. A deal created straight into Won or Lost gets today as its close date unless another date is entered, and a deal created in Won makes its main contact a customer. No "moved" entry is added for a new deal.
4. **Stage and probability changed in the same save.** A new stage brings its own probability (rule 2), but someone might edit both fields in the form at once. *Decision:* if the probability field was changed in that save, the value typed in wins. If not, the new stage's usual probability applies. The close date works the same way: a date typed in that save wins over the stage rule, though a won or lost deal can't be left without one. A change counts as typed when the value saved differs from the stored one.
5. **Deal activities on the main contact's timeline.** If the main contact of a deal changes, the deal's activities could stay with the old contact or move to the new one. *Decision:* the timeline is worked out when it's shown, so the activities follow whoever is the main contact now. Deleting a contact doesn't delete activities on deals, because those belong to the deal.
6. **Which contacts can be a deal's main contact.** *Decision:* only contacts at the deal's organization. If a deal is moved to another organization and its main contact doesn't belong there, the main contact is cleared, and the form says so before saving. If a contact later moves to another organization, the deals where they are main contact keep them.
7. **Entering dates day first.** Chrome's own date field follows the computer's region setting, so it may show 12/13/2026. *Decision:* use a date-picker library set to `dd.MM.yyyy`, so dates look the same in forms and everywhere else.
8. **Fonts with no internet.** The brand fonts come from Google Fonts, but the app must work offline. *Decision:* bundle the fonts with the app through the `@fontsource` npm packages and don't load anything from a CDN.
9. **"One command" on a new computer.** The first run also needs `npm install`, and Node and uv need to be installed already. *Decision:* `docs/STATUS.md` lists the two prerequisites, then `npm install` once, then `npm run dev` every time. `npm run dev` runs the backend through `uv run`, which installs the Python packages by itself.
10. **Cerulean and Raspberry with white text are hard to read when small.** White on Cerulean scores 3.96:1 and white on Raspberry 3.62:1, below the usual 4.5:1 for small text. Sea Green, Marigold and Coral can't be used as text on white at all. *Decision:* use the brand colors as given for fills, charts and large or bold labels. Use the darker variants in [Colors](#colors) for small text and small badges.
11. **Time zone and "today".** *Decision:* "today", "overdue", "late" and the months on the dashboard all use the local time of the computer it runs on. The sample data is dated relative to the day it's created, so a reset brings it up to date.
12. **Currency.** *Decision:* amounts are in euros, not US dollars. They are written the English way, such as `€48,200`. Dashboard tiles shorten large figures to `€1.24M`, and the exact amount shows on hover. Amounts are whole euros.
13. **Which follow-ups the dashboard shows.** *Decision:* every follow-up not yet done, in three groups (Overdue, Today and Upcoming), sorted by date in a panel that scrolls. The panel's heading shows how many are overdue.
14. **Where the mode is remembered.** The choice could be saved in the database or in the browser. *Decision:* in the browser's local storage, read before the page is first drawn, so light mode never flashes while dark mode loads. It needs no API change, and it survives a restart and `npm run seed`. Clearing Chrome's site data brings back light mode. The app doesn't follow the computer's own dark mode setting.
15. **Bright fills on dark panels.** The brand gives dark mode a `#04232E` page and black panels. The pale stage ramp, the bright status badges and the pale alert backgrounds would glow on black. *Decision:* in dark mode each of these fills has its own darker version of the same hue, with Sea Mist or a lightened text color on it ([Colors](#colors)). Negotiation stays full Cerulean with white bold text in both modes, as concern 10 allows. The brand colors stay as they are for buttons, chart lines and bars, and the sidebar mark, since they read well on black.

## 1. Scope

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

## 2. Records

### Organization

| Field | Type | Rules |
|---|---|---|
| name | text | Required, up to 120 characters |
| website | text | Optional. Shown as a link. `https://` is added if no scheme is typed |
| industry | text | Optional. A text field that suggests the industries already in use |
| notes | long text | Optional |

### Contact

| Field | Type | Rules |
|---|---|---|
| name | text | Required, one field for the full name, up to 120 characters |
| email | text | Optional, checked as an email address if given |
| phone | text | Optional, free text |
| job_title | text | Optional |
| organization | link | Optional. Cleared when the organization is deleted |
| status | choice | Lead, Qualified or Customer. New contacts start as Lead |

### Deal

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

### Activity

| Field | Type | Rules |
|---|---|---|
| type | choice | Note, Call or Email. Stage changes are a fourth type that only the app creates |
| contact or deal | link | Exactly one of the two. Set by where the activity is logged and can't be changed |
| description | long text | Required for notes, calls and emails |
| occurred at | date and time | Required. Defaults to now |
| follow-up date | date | Optional |
| done | yes or no | Only meaningful with a follow-up date. Starts as no |
| from stage, to stage | choice | Stage changes only |

Every record also has an id and the time it was created and last changed.

## 3. Rules

**Stage changes.** These rules apply in the same way whether the stage changes on the board or in the deal's form.

1. Any change of stage adds a stage-change entry to the deal, such as "Moved from Proposal to Negotiation", dated now. These entries can't be edited or deleted on their own.
2. The deal takes the new stage's usual probability: New 10%, Qualified 20%, Proposal 40%, Negotiation 60%, Won 100% and Lost 0%. The exception is concern 4.
3. Moving to Won or Lost sets the close date to today. It can be edited afterwards. Moving from Won or Lost back to an open stage clears the close date. Moving between open stages leaves it as it is. In the form, a close date typed in the same save wins (concern 4).
4. Moving to Won makes the main contact a Customer if they aren't one already.
5. A card dropped in a column takes the place where it was dropped. The other cards in that column, and in the column it left, keep their order.

**Deleting.** A deletion happens in one transaction, so it all happens or none of it does.

- *Organization:* its contacts stay, with no organization. Its deals are deleted, along with their activities.
- *Contact:* its own activities and follow-ups are deleted. Deals where they are the main contact stay, with no main contact.
- *Deal:* its activities, follow-ups and stage-change entries are deleted.
- *Activity:* deletes only itself.

Before deleting, the dialog asks for confirmation and says what will happen, with the counts. For example: "Delete Northwind Traders? Its 4 contacts will be kept without an organization. Its 3 deals and their 17 activities will be deleted." If nothing is linked, it just asks.

**Timelines.** Newest first. The timeline holds:

- a contact's activities, plus every activity and stage change on deals where they are the main contact now, each labelled with the deal's name
- a deal's activities and stage changes

**Follow-ups.** An activity with a follow-up date that isn't done is a follow-up. It is overdue when its date is before today. It can be marked done from the dashboard or a timeline, and marking it done can be undone from the timeline.

## 4. Screens

### Layout

- A fixed sidebar on the left holds the Accountable wordmark and the five sections in this order: Dashboard, Organizations, Contacts, Deals, Pipeline. Each has an icon and a label, and the current one is highlighted. At the bottom sit today's date and the light and dark mode switch.
- The main area has a page header with the title on the left and the page's main action on the right, such as "New deal". Below it sits the content, in panels on the page background (white in light mode, black in dark mode).
- The layout is built for 1280 to 1920 pixels wide, and below 1280 it still works. The pipeline board scrolls sideways when its six columns don't fit, as at 1280.
- Addresses: `/`, `/pipeline`, `/deals`, `/deals/:id`, `/contacts`, `/contacts/:id`, `/organizations` and `/organizations/:id`. Refresh and the browser's back button work everywhere.

### Tables (Organizations, Contacts, Deals)

- They have a search box at the top that filters as you type, ignoring case, across the columns listed below. Every row is shown, with no paging.
- Click a heading to sort by that column. Click again to reverse. An arrow shows the sort order.
- Click a row to open the record. Each row ends with Edit and Delete icon buttons, with tooltips.
- "New ..." opens the form. A form opens as a panel that slides in from the right and saves with Save, or with Ctrl+Enter or Cmd+Enter. Cancel, the Close button and Esc close it without saving. A click beside it doesn't, so nothing typed is lost. Errors show under each field.
- When search finds nothing, the table says "No organizations match "acme"." When there are no records at all, it says so and shows the add button.

| Table | Columns | Searched |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Open deals (count), Open value | name, industry, website |
| Contacts | Name, Organization, Job title, Email, Phone, Status | name, organization, job title, email, phone |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | name, organization, main contact |

- Contacts have a status filter above the table, a set of buttons labelled All, Lead, Qualified and Customer, each with its count. The filter and the search work together.
- In the Deals table, a late deal's close date is in the Raspberry text color with a small "Late" badge.

### Record pages

These pages have two columns. On the left is a details panel with every field, an Edit button and a Delete button. On the right are the related records.

- **Organization:** a details panel, then a Contacts panel (name, job title, status) and a Deals panel (name, stage, value, close date). Each row links to its record. Both panels have an add button that fills in the organization.
- **Contact:** details, including a link to the organization, a list of deals where they are the main contact, and the timeline.
- **Deal:** details, including a stage badge, expected revenue and a Late badge when it's late, and the timeline.

**Timeline:** at the top, a "Log activity" bar with three buttons for Note, Call and Email. It opens a short form with the description, when it happened (defaults to now) and an optional follow-up date. Below it come the entries, newest first. Each shows an icon for its type, the description, the date and time, and for a contact the deal it came from. Follow-ups show their date and a checkbox, and turn to the Raspberry text color when overdue. Stage changes are drawn as a slimmer line with the two stage badges. Activities can be edited and deleted from a menu on each entry.

### Pipeline

- There are six columns, one per stage, in order. Each column header shows the stage name, the number of deals, the total value and the expected revenue.
- Above the board, a summary shows the open deals' total value and expected revenue, and the number of open deals.
- A card shows the deal name, the organization, the value, the close date and the probability, plus the main contact's name if there is one. A late card has a pale Raspberry background and a "Late" badge, so it stands out without a border.
- Drag a card to any place in any column, including higher or lower in its own column. The drop is drawn straight away, the totals update immediately, and the change is saved in the background. If saving fails, the card goes back and an error message says so. While dragging, a card moves to another column only when the pointer is inside that column, and the board scrolls sideways only when the pointer is near its edge.
- Each column has an "Add deal" button at the bottom, which opens the deal form with that stage already chosen. The new card goes to the bottom of the column.
- Click a card, without dragging it, to open the deal.
- Cards can also be moved with the keyboard, using the drag-and-drop library's keyboard support.

### Dashboard

The figures are worked out by the backend from the data, using the definitions in section 2. "Last 12 months" means the current month and the 11 before it, by close date.

The layout follows the mockup (section 5): a main column on the left and a rail on the right, 372 px wide, holding follow-ups and recent activity.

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
5. **Follow-ups,** at the top of the rail: the panel from concern 13. Each row shows the date as a small day-and-month block, the description, the contact or deal as a link, and a round checkbox to mark it done. Overdue rows have a pale Raspberry background with the date block in Raspberry, and rows due today a pale Marigold background with the date block in Marigold.
6. **Recent activity,** below it in the rail: the 10 most recent entries of any kind as a timeline, with the contact or deal each one belongs to as a link and the date and time. A stage change shows the two stages as colored badges.

Charts include axis labels, `€` on amount axes and month names such as "Dec 26", and hovering shows exact values.

## 5. Visual design

### Chosen design

The look follows the "Open ledger" mockup, `docs/mockups/2-open-ledger.html`, with screenshots beside it, as closely as the libraries allow. The mockup shows light mode. Dark mode has the same layout, with the dark colors in [Colors](#colors). Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.

- **Sidebar:** full height, in the panel color. At the top, the wordmark with a mark of three rising bars in Sea Green, Marigold and Coral, and the tagline under it. Below that, the five sections, with the current one on a pale Sea Green background in dark Sea Green text (in dark mode, a deep green background with light green text). At the bottom, a small panel with today's date, and under it the mode switch.
- **Mode switch:** a small switch with a sun icon on one side and a moon on the other, labelled "Dark mode" for screen readers and as a tooltip. It shows which mode is on, changes mode at once on click, Space or Enter, and keeps the choice (concern 14).
- **Dashboard:** as in section 4, a main column with a rail on the right.
- **Pipeline:** the board totals sit at the top right, beside "New deal". Each column is tinted in its stage's color (Lost in grey). Its header shows the stage name, the number of deals in a pill in the panel color, the total value and the expected revenue.
- **Cards:** in the panel color, showing the organization, the deal name, the value, a thin bar for the probability, the close date and the probability. A late card is pale Raspberry with a "Late" flag in place of the probability, and an open deal with no close date shows "No close date". The app's cards also show the main contact's name, which the mockup leaves out.
- **Dragging:** a grey space shows where the card will land, the totals change at once, and a short message confirms a change of stage.


### Fonts

The fonts are bundled locally through `@fontsource` (concern 8).

- **Instrument Sans** for headings, labels and body text. Page titles are 28 px semibold, panel titles 16 px semibold, and body text 14 px.
- **JetBrains Mono** for amounts, percentages, dates, counts and figures in tables, tiles and cards, so the digits line up. Dashboard tiles show their figures at 32 px.
- **Instrument Serif** used once, for the tagline under the wordmark in the sidebar: *Sales, accounted for.*

### Colors

Every color is a token, defined once for each mode (section 6). Light mode is unchanged from before dark mode existed.

| Use | Light mode | Dark mode |
|---|---|---|
| Page background | `#F0F4F5` | `#04232E` |
| Panels and cards | `#FFFFFF`, rounded 12 px (cards 10 px), no outline, a very soft shadow | `#000000`, same shape, a soft black shadow |
| Secondary fills (secondary buttons, hover, and inputs' background in dark mode; in light mode inputs are white) | `#EEF3F4` | `#10262E` |
| Lines (table rules, chart grid) | `#E3EAEC` | `#1C3640` |
| Text | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Muted text (labels, secondary lines) | `#4E6B76` | `#8FA6AD` |
| Primary buttons | Sea Green `#06D6A0` with Midnight text | the same |
| Current nav item | pale Sea Green `#DDF8F0` with `#037A5C` text | `#06302A` with `#3DDBB0` text |
| Links, focus rings | Cerulean `#118AB2`, and `#0D7194` for small text | Cerulean, and `#5CB8D9` for small text |
| Alerts (late, overdue, delete) | Raspberry `#EF476F`, and `#B8234A` for small text | Raspberry, and `#F57D99` for small text |
| Pale alert background (late card, overdue row) | `#FDECF0` | `#3B1420` |
| Due today | Marigold `#FFC145` as a fill, `#FFF4DC` as a pale background, and `#7A5200` for text | Marigold as a fill, `#33280C` as a background, and `#FFCF70` for text |
| Success text (Won) | `#037A5C` | `#3DDBB0` |
| Coral `#F78C6B` | Lead status, and `#A8432A` for text | Coral, and `#F9A385` for text |

In light mode the darker text colors reach at least 4.5:1 on white and on the page background. In dark mode text, muted text and the lightened text colors reach at least 4.5:1 on black, on the page background, on the secondary fill and on the dark alert and due-today backgrounds.

**Stage colors** (concerns 1 and 15), used for badges, column headers, the funnel and the stacked bar:

| Stage | Light fill | Text on it | Dark fill | Text on it |
|---|---|---|---|---|
| New | `#CFE8F0` | Midnight | `#0E3A49` | Sea Mist |
| Qualified | `#8CC9DE` | Midnight | `#0F4F66` | Sea Mist |
| Proposal | `#4AA8C8` | Midnight | `#0F5E7A` | Sea Mist |
| Negotiation | Cerulean `#118AB2` | White, bold | Cerulean `#118AB2` | White, bold |
| Won | Sea Green `#06D6A0` | Midnight | `#0A4A3A` | `#3DDBB0` |
| Lost | `#C9D3D6` | Midnight | `#33464D` | Sea Mist |

In dark mode the Cerulean ramp runs from deep to full, so Negotiation is still the strongest of the open stages.

**Contact status badges:** Lead in Coral, Qualified in Marigold and Customer in Sea Green, each with Midnight text. These are three things side by side, as the brand describes. In dark mode they become deep fills with lightened text: Lead `#4A2518` with `#F9A385`, Qualified `#3D2E0A` with `#FFCF70`, and Customer `#0A4A3A` with `#3DDBB0`.

**Charts** follow the mode: the axis labels use the muted text color, the grid uses the line color, and tooltips are drawn like toasts: Midnight with white text in light mode, Sea Mist with Midnight text in dark mode. The revenue line and the Won bars stay Sea Green in both modes, the Lost bars use the Lost stage fill, and the funnel uses the stage fills above.

The brand's rules apply throughout: no border on one edge of a panel, no line across the top of the page, and at most one gradient, the light fill under the revenue line.

### Components

- Buttons: primary in Sea Green with Midnight text, secondary on the secondary fill in the text color, and destructive in Raspberry with white bold text, in both modes. All are 36 px high with 8 px corners.
- Badges: pills with 12 px semibold text.
- Empty states: a single plain sentence and an action button, with no illustrations.
- Toasts in the bottom right for saves, deletes and errors, written in plain words such as "Deal saved." and "Couldn't save the deal. Try again." They have no close button and let clicks through to whatever is under them. A toast is Midnight with white text in light mode and Sea Mist with Midnight text in dark mode. An error toast is `#B8234A` with white text in both.
- Form panels, confirm dialogs, menus and the date picker take the panel color, text colors and lines of the current mode, and the backdrop behind a panel or dialog darkens the page in both modes.

### Formats

| What | Format | Example |
|---|---|---|
| Date | `dd.MM.yyyy` | 13.12.2026 |
| Date and time | `dd.MM.yyyy HH:mm`, 24-hour | 13.12.2026 14:30 |
| Month on a chart | `MMM yy` | Dec 26 |
| Amount | `€` and thousands separated by commas, whole euros | €48,200 |
| Short amount on tiles | `€` and K or M | €1.24M |
| Percent | whole number | 40% |

### Tone

Labels are short and plain, such as "New deal", "Log call", "Mark done" and "Delete contact". There are no exclamation marks and no jargon, and amounts always show their currency.

## 6. Architecture

- **Backend** (`backend/`): FastAPI under `/api` on port 8000. SQLAlchemy Core table definitions, with no raw SQL, and a SQLite file in `data/accountable.db`, which git ignores. The path can be changed with the `ACCOUNTABLE_DB` environment variable, which the tests use. Foreign keys are switched on, and the delete rules in section 3 are also written out in the service code, inside a transaction. The tables and the sample data are created when the database file doesn't exist yet. Request and response bodies are Pydantic models, and bad input returns 422 with a message per field.
- **Frontend** (`frontend/`): React, TypeScript and Vite on port 5173, with `/api` proxied to the backend.
- **Libraries:**

| What | Library |
|---|---|
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit |
| Dates | date-fns |
| Date picker | react-datepicker |
| Icons | lucide-react |

Styling uses CSS modules with the brand tokens as CSS variables, all defined in `frontend/src/styles/tokens.css`: once for light mode, and again for dark mode under `data-theme="dark"` on the `<html>` element. No other file holds a color value. Charts read the same variables, and the date picker's own styles are restyled from them. A small script in `index.html` reads the saved mode from local storage and sets `data-theme` before the page is drawn (concern 14). Dark mode adds no dependencies.

- **Commands** (root `package.json`):
  - `npm run dev` starts both servers.
  - `npm run seed` deletes the database and fills it with new sample data. If the app is running, refresh the browser afterwards.
  - `npm test` runs every suite in turn, even after one fails (the frontend typecheck, Vitest, pytest and Playwright), prints a PASS/FAIL summary and fails if any suite failed. `npm run test:unit`, `npm run test:api` and `npm run test:e2e` run one suite.
  - `npm run check` runs every check in turn, even after one fails, prints a PASS/FAIL summary and fails if any failed: Prettier and ESLint (recommended TypeScript, React Hooks and accessibility rules) for the frontend and the end-to-end tests, ruff format and ruff check for the backend, a cyclomatic complexity of at most 15 per function (ESLint's `complexity`, ruff's C901), tsc and ty for types, gitleaks over the files (allowing only the git-ignored `.env`) and over the history of every branch, then the suites of `npm test`. Vitest and pytest each fail below 80% coverage of lines, statements, functions and branches. `npm run check:quick` leaves out the end-to-end tests. `npm run format` fixes the formatting with Prettier and ruff format.
  - A pre-commit hook (lefthook, installed by `npm install`) formats the staged files, then runs lint, types and gitleaks on them, without the tests.
  - GitHub Actions (`.github/workflows/ci.yml`) runs one job, `check`, on every push to any branch: gitleaks over the files and every branch's history first, then `npm run check` with the runner's Google Chrome. When it fails, it uploads the Playwright HTML report. It uses no secrets.

### API

| Method and path | Purpose |
|---|---|
| `GET /api/organizations` | List, each with contact count, open deal count and open value |
| `POST /api/organizations` | Create |
| `GET /api/organizations/{id}` | One organization, with its contacts and deals |
| `PUT /api/organizations/{id}` | Update |
| `GET /api/organizations/{id}/delete-preview` | Counts for the delete dialog |
| `DELETE /api/organizations/{id}` | Delete, by the rules |
| `GET /api/contacts?status=` | List, with the organization's name |
| `POST`, `GET`, `PUT`, `DELETE /api/contacts[/{id}]` | As for organizations. `GET` includes the deals where they are the main contact |
| `GET /api/contacts/{id}/delete-preview` | Counts |
| `GET /api/contacts/{id}/timeline` | Timeline, by the rules |
| `GET /api/deals` | List, with names of the organization and the main contact, and `is_late` |
| `POST`, `GET`, `PUT`, `DELETE /api/deals[/{id}]` | As above. `PUT` applies the stage rules |
| `GET /api/deals/{id}/delete-preview` | Counts |
| `GET /api/deals/{id}/timeline` | Timeline |
| `POST /api/deals/{id}/move` | `{stage, index}`: moves the card to a place in a column and applies the stage rules if the stage changed. Returns the deal and its column's new order |
| `POST /api/activities` | Log a note, call or email on a contact or a deal |
| `PUT`, `DELETE /api/activities/{id}` | Edit or delete one. Stage changes are refused |
| `PATCH /api/activities/{id}` | `{done}`: mark a follow-up done or not done |
| `GET /api/dashboard` | Everything the dashboard shows, in one response |
| `GET /api/industries` | The industries already in use, for suggestions |

Dates travel as ISO 8601 (`2026-12-13`), and the frontend formats them for display. Positions are whole numbers within a column. A move renumbers the cards in the columns it touches, which is cheap with a few hundred deals.

## 7. Sample data

The seed script is in `backend/` and run by `npm run seed`. It uses a fixed random seed, so every reset gives the same records, dated relative to today.

- **25 organizations** in at least six industries, such as software, manufacturing, retail, healthcare, logistics and professional services. They have made-up but plausible names and `.example` websites, so no real company is named.
- **75 contacts,** about 30 leads, 20 qualified and 25 customers, with 3 to 4 at most organizations and a few with no organization.
- **60 deals:**
  - about 30 open, spread over the four open stages, with values from €5,000 to €250,000, close dates over the next four months, and 4 or 5 late
  - about 20 won and 10 lost, closed across the last 12 months so every month of the charts has data
  - some stage-change entries on deals, so their timelines and the recent activity show moves
- **About 200 activities** across contacts and deals, of all three types. About 10 have open follow-ups, a few of them overdue, one or two due today and the rest in the next two weeks.
- Every won deal's main contact is a Customer.

## 8. Quality

- **Speed:** with a few hundred of each record, every page loads and every search, sort or drop responds in under 200 ms on a normal laptop.
- **Persistence:** every change is saved by the backend before the app shows it as saved, except card moves, which are shown first and undone if saving fails. Everything survives a refresh and a restart.
- **Offline:** nothing is loaded from the internet.
- **Browser:** the current Google Chrome. The console stays free of errors and warnings in normal use.
- **Accessibility:** contrast meets the targets in [Colors](#colors), in both modes. Everything can be reached with the keyboard, with a visible focus ring. Icon buttons have labels, and charts have a text summary for screen readers.

## 9. Tests

- **Backend (pytest),** against a temporary database:
  - every rule in section 3: stage probabilities, close dates, customer promotion, the hand-set probability, reopening and its cleared close date, card order after moves, the delete rules and delete-preview counts, and timelines including deal activities on the main contact
  - every dashboard figure, against a small fixed data set
  - validation errors
- **Frontend (Vitest):** date and money formatting, late and overdue checks, client-side search and sort, the form validation, reading and saving the mode, and the screens and shared components, with at least 80% coverage.
- **End to end (Playwright with Chrome):** these start the app on its own ports with its own database. They cover: a smoke test of the sample data, the fonts, and refresh and back on every address; create, search, sort, edit and delete for each table, with checks after a reload; the status filter; dragging between and within columns, with totals and a reload; adding a deal in a column; logging an activity and seeing it on both timelines; marking a follow-up done from the dashboard; the dashboard figures changing after a deal is won; the reset command; and the mode switch, which starts in light mode, turns the app dark on every section and keeps dark mode after a reload. Each test also fails if the browser console shows an error.
