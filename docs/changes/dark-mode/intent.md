# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- **Where the choice is kept:** in the browser's localStorage, applied before the first paint so light mode never flashes. No API or database change, and it survives a restart and `npm run seed`.
- **Where the toggle sits:** a small labelled sun/moon switch at the bottom of the sidebar, beside the date panel, so it is on every page.
- **Colored fills in dark mode:** the stage colors, contact status badges and the pale Raspberry and Marigold backgrounds (late, overdue, due today) each get a dark-mode token: deeper versions of the same hues, with Sea Mist or lightened text, so nothing glows on the dark panels.
- **Surfaces and ink** come from the brand skill: page background `#04232E`, black panels and cards, and Sea Mist `#CDD8DB` as the main text color.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
