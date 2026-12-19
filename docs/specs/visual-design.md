# Spec: visual design

Part of the spec: see [docs/spec.md](../spec.md) for the summary and the index of areas. The brand skill (`.claude/skills/brand`) decides how it looks. The look of the Dashboard and the Pipeline is in [dashboard.md](dashboard.md#look) and [pipeline.md](pipeline.md#look), and how the tokens are built in [architecture.md](architecture.md).

## Decisions

1. **Six stages, five brand colors.** The brand gives three colors for things side by side, then a fourth and a fifth. The pipeline has six stages, and Raspberry already means "alert" (late deals, overdue follow-ups). *Decision:* the four open stages use a ramp of Cerulean from light to full, because they are steps in order. Won is Sea Green, Lost is a neutral grey taken from Midnight, and Raspberry is kept for alerts only.
7. **Entering dates day first.** Chrome's own date field follows the computer's region setting, so it may show 12/13/2026. *Decision:* use a date-picker library set to `dd.MM.yyyy`, so dates look the same in forms and everywhere else.
8. **Fonts with no internet.** The brand fonts come from Google Fonts, but `npm run dev` must work offline, and the built app reaches only Supabase. *Decision:* bundle the fonts with the app through the `@fontsource` npm packages and don't load anything from a CDN.
10. **Cerulean and Raspberry with white text are hard to read when small.** White on Cerulean scores 3.96:1 and white on Raspberry 3.62:1, below the usual 4.5:1 for small text. Sea Green, Marigold and Coral can't be used as text on white at all. *Decision:* use the brand colors as given for fills, charts and large or bold labels. Use the darker variants in [Colors](#colors) for small text and small badges.
12. **Currency.** *Decision:* amounts are in euros, not US dollars. They are written the English way, such as `€48,200`. Dashboard tiles shorten large figures to `€1.24M`, and the exact amount shows on hover. Amounts are whole euros.
14. **Where the theme is remembered, and what System means.** The choice could be saved with the person in the database, or in the browser. *Decision:* in the browser's local storage, read before the page is first drawn, so the wrong mode never flashes. There are three choices: Light, Dark and System. System follows the device's light or dark setting, and changes with it while the app is open. System applies until someone chooses, and a light or dark choice saved before System existed is kept. The choice belongs to the browser, not the person: it stays after signing out, the sign-in screen uses it, and two people on one browser share it. It survives a restart and `npm run seed`. Clearing Chrome's site data brings back System.
15. **Bright fills on dark panels.** The brand gives dark mode a `#04232E` page and black panels. The pale stage ramp, the bright status badges and the pale alert backgrounds would glow on black. *Decision:* in dark mode each of these fills has its own darker version of the same hue, with Sea Mist or a lightened text color on it ([Colors](#colors)). Negotiation stays full Cerulean with white bold text in both modes, as concern 10 allows. The brand colors stay as they are for buttons, chart lines and bars, and the sidebar mark, since they read well on black.

## Chosen design

The look follows the "Open ledger" mockup, `docs/mockups/2-open-ledger.html`, with screenshots beside it, as closely as the libraries allow. The mockup shows light mode, and has no top bar, user menu or sign-in screen: these follow its panels, type and colors. Dark mode has the same layout, with the dark colors in [Colors](#colors). Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.

- **Sidebar:** full height, in the panel color. At the top, the wordmark with a mark of three rising bars in Sea Green, Marigold and Coral, and the tagline under it. Below that, the five sections, with the current one on a pale Sea Green background in dark Sea Green text (in dark mode, a deep green background with light green text). At the bottom, a small panel with today's date.
- **Top bar:** 56 px high, on the page background, with no line or shadow under it, so it reads as part of the page (the brand has no line across the top of the page). The search box is 440 px wide and 36 px high, on the secondary fill with 8 px corners, with a search icon on the left, the placeholder in muted text, and the shortcut on the right as a small pill in JetBrains Mono. Your initials sit at the right end.
- **Search results:** a panel in the panel color, 520 px wide, under the search box, scrolling when long. Each group has a heading in 12 px semibold muted text. Each row has the kind's icon, the name in the text color with the matching part in semibold, and a muted second line. Deals show their value in JetBrains Mono and a stage badge, and contacts a status badge. The row under the arrow keys or the pointer is on the secondary fill.
- **Initials:** a 32 px circle in Sea Green with Midnight 13 px semibold initials, in both modes, with the focus ring when focused.
- **User menu:** a panel in the panel color, 260 px wide, under the initials and lined up with their right edge. Your name is 14 px semibold and your email 12 px muted. Theme is a set of three buttons side by side on the secondary fill, each with an icon (sun, moon and monitor) and its label, the chosen one in the current nav item's colors. Sign out has a sign-out icon and the text color.
- **Sign-in screen:** the page background with one panel, 400 px wide, centered across and a little above the middle. In it, the wordmark with its mark and tagline, the heading "Sign in" at the page title size, the two fields full width, and the primary button full width. Errors are in the small alert text color, and the note under the form is muted. No illustration, no picture behind it, and no gradient.
- **Dashboard:** see [dashboard.md](dashboard.md#look).
- **Pipeline, cards and dragging:** see [pipeline.md](pipeline.md#look).

## Fonts

The fonts are bundled locally through `@fontsource` (concern 8).

- **Instrument Sans** for headings, labels and body text. Page titles are 28 px semibold, panel titles 16 px semibold, and body text 14 px.
- **JetBrains Mono** for amounts, percentages, dates, counts and figures in tables, tiles and cards, so the digits line up. Dashboard tiles show their figures at 32 px.
- **Instrument Serif** used only for the tagline under the wordmark, in the sidebar and on the sign-in screen: *Sales, accounted for.*

## Colors

Every color is a token, defined once for each mode ([architecture.md](architecture.md)). Light mode is unchanged from before dark mode existed. Sign-in, search and the user menu use only the colors below and add none.

| Use | Light mode | Dark mode |
|---|---|---|
| Page background | `#F0F4F5` | `#04232E` |
| Panels and cards | `#FFFFFF`, rounded 12 px (cards 10 px), no outline, a very soft shadow | `#000000`, same shape, a soft black shadow |
| Dropdowns (search results, user menu, row menus, date picker) | As panels, with a stronger shadow | As panels, with a stronger black shadow and a 1 px ring in the line color, since a black shadow can't show against the black panels under them |
| Secondary fills (secondary buttons, hover, and inputs' background in dark mode; in light mode inputs are white) | `#EEF3F4` | `#10262E` |
| Lines (table rules, chart grid) | `#E3EAEC` | `#1C3640` |
| Text | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Muted text (labels, secondary lines) | `#4E6B76` | `#8FA6AD` |
| Primary buttons, and your initials | Sea Green `#06D6A0` with Midnight text | the same |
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

## Components

- Buttons: primary in Sea Green with Midnight text, secondary on the secondary fill in the text color, and destructive in Raspberry with white bold text, in both modes. All are 36 px high with 8 px corners.
- Badges: pills with 12 px semibold text.
- Empty states: a single plain sentence and an action button, with no illustrations.
- Toasts in the bottom right for saves, deletes and errors, written in plain words such as "Deal saved." and "Couldn't save the deal. Try again." They have no close button and let clicks through to whatever is under them. A toast is Midnight with white text in light mode and Sea Mist with Midnight text in dark mode. An error toast is `#B8234A` with white text in both.
- Form panels, confirm dialogs, menus and the date picker take the panel color, text colors and lines of the current mode, and the backdrop behind a panel or dialog darkens the page in both modes.

## Formats

| What | Format | Example |
|---|---|---|
| Date | `dd.MM.yyyy` | 13.12.2026 |
| Date and time | `dd.MM.yyyy HH:mm`, 24-hour | 13.12.2026 14:30 |
| Month on a chart | `MMM yy` | Dec 26 |
| Amount | `€` and thousands separated by commas, whole euros | €48,200 |
| Short amount on tiles | `€` and K or M | €1.24M |
| Percent | whole number | 40% |

## Tone

Labels are short and plain, such as "New deal", "Log call", "Mark done" and "Delete contact". There are no exclamation marks and no jargon, and amounts always show their currency.
