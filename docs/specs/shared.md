# Spec: shared

What every area shares. Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas.

## Decisions

11. **Time zone and "today".** The team shares one server, and Render runs it in UTC. *Decision:* "today", "overdue", "late", "now" and the months on the dashboard all use one time zone for the whole team: the one set for the service (`TZ` in `render.yaml`, Europe/Berlin), or the computer's own when it runs on one computer. The sample data is dated relative to the day it's created, so a reset brings it up to date.
20. **Two people changing the same thing.** *Decision:* the last save wins, with no warning. Other people's changes show when a page is opened or Chrome's tab comes back into view, not while you look at it. A card dropped on the board takes its place in the column as it is on the server at that moment, and the board then shows the column's order from the server. Saving or opening a record someone else has deleted says "This deal was deleted." (or organization, contact or activity) and goes back to its list.

## Records

Every record also has an id, the time it was created and last changed, and who created and last changed it ([users.md](users.md#who-added-and-changed-a-record)), beside the fields its area file lists.

## Deleting

A deletion happens in one transaction, so it all happens or none of it does. What each deletion removes is in the Deleting part of the record's area file: [organizations](organizations.md#deleting), [contacts](contacts.md#deleting), [deals](deals.md#deleting) and [activities](activities.md#deleting).

Before deleting, the dialog asks for confirmation and says what will happen, with the counts. For example: "Delete Northwind Traders? Its 4 contacts will be kept without an organization. Its 3 deals and their 17 activities will be deleted." If nothing is linked, it just asks.

## Layout

- A fixed sidebar on the left holds the Accountable wordmark and the five sections in this order: Dashboard, Organizations, Contacts, Deals, Pipeline. Each has an icon and a label, and the current one is highlighted. At the bottom sits today's date.
- A top bar runs across the main area, above the page header: the search box on the left ([search.md](search.md)) and your initials, which open the user menu, on the right ([users.md](users.md#user-menu)).
- The main area has a page header with the title on the left and the page's main action on the right, such as "New deal". Below it sits the content, in panels on the page background (white in light mode, black in dark mode).
- The layout is built for 1280 to 1920 pixels wide, and below 1280 it still works. The pipeline board scrolls sideways when its six columns don't fit, as at 1280. Below 1280, a table that doesn't fit scrolls sideways inside its panel, so its last columns and the Edit and Delete buttons stay in reach. From 1280 up every table fits the sample data. A column is never narrower than the longest word in it, so a word that is too wide, such as a long surname, still makes a table scroll sideways at 1280: Contacts has about 8 px to spare there.
- Addresses: `/`, `/pipeline`, `/deals`, `/deals/:id`, `/contacts`, `/contacts/:id`, `/organizations` and `/organizations/:id`. Refresh and the browser's back button work everywhere. Signed out, every address shows the sign-in screen ([users.md](users.md#sign-in-screen)).

## Tables (Organizations, Contacts, Deals)

- They have a search box at the top that filters as you type, ignoring case, across the columns each table's area file lists. Every row is shown, with no paging.
- Click a heading to sort by that column. Click again to reverse. An arrow shows the sort order.
- Click a row to open the record. Each row ends with Edit and Delete icon buttons, with tooltips. Delete's tooltip lines up with the button's right edge, so it stays inside the panel.
- Figures in JetBrains Mono, such as phone numbers, values and probabilities, stay on one line. Text columns, such as names and job titles, wrap when space is short.
- "New ..." opens the form. A form opens as a panel that slides in from the right and saves with Save, or with Ctrl+Enter or Cmd+Enter. Cancel, the Close button and Esc close it without saving. A click beside it doesn't, so nothing typed is lost. Errors show under each field.
- When search finds nothing, the table says "No organizations match "acme"." When there are no records at all, it says so and shows the add button.

Each table's columns and searched fields are in its area file: [Organizations](organizations.md#table), [Contacts](contacts.md#table) and [Deals](deals.md#table).

## Record pages

These pages have two columns. On the left is a details panel with every field, then who added and last changed the record ([users.md](users.md#who-added-and-changed-a-record)), an Edit button and a Delete button. On the right are the related records. What each page shows is in its area file: [organization](organizations.md#record-page), [contact](contacts.md#record-page) and [deal](deals.md#record-page).
