# Plan: dark mode

Builds the dark mode described in `intent.md` and in `docs/spec.md` (concerns 14 and 15, Colors, Components, Architecture). No backend change and no new dependency.

## Files that change

**New**

| File | What it holds |
|---|---|
| `frontend/src/theme.ts` | `readMode()`, `saveMode(mode)` and `applyMode(mode)`: the local storage key, the two modes, and setting `data-theme` and `color-scheme` on `<html>`. Anything unreadable counts as light |
| `frontend/src/theme.test.ts` | Unit tests for the above |
| `frontend/src/ui/ModeSwitch.tsx`, `ModeSwitch.module.css`, `ModeSwitch.test.tsx` | The sun and moon switch: a `button` with `role="switch"`, `aria-checked`, the label and tooltip "Dark mode" |
| `frontend/src/styles/tokens.test.ts` | Guards for the tokens: both modes define the same colors, text pairs meet their contrast, and no other file holds a color value |
| `e2e/mode.spec.ts` | End-to-end tests for the switch |
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` | The screenshots the intent asks for |

**Changed**

| File | Change |
|---|---|
| `frontend/index.html` | A small inline script in `<head>` that applies the saved mode before the page is drawn |
| `frontend/src/styles/tokens.css` | New light tokens for every color now written elsewhere, at their exact current values. A `:root[data-theme="dark"]` block with the dark values from the spec |
| `frontend/src/styles/global.css` | Color values replaced by tokens, including the chart tooltip and the date picker. The date picker's own states (hover, selected, today, disabled, outside the month, time list) restyled from tokens so the library's light colors don't show in dark mode |
| CSS modules with color values: `activities/ActivityForm`, `activities/EntryIcon`, `activities/Timeline`, `contacts/ContactsPage`, `dashboard/Dashboard`, `pipeline/Pipeline`, `ui/Badge`, `ui/Button`, `ui/ConfirmDialog`, `ui/DataTable`, `ui/Details`, `ui/Field`, `ui/SlideOver`, `ui/Toasts` | Each `#hex`, `rgba()` and `#fff` replaced by a token |
| `frontend/src/dashboard/Funnel.tsx`, `RevenueChart.tsx`, `WonLostChart.tsx` | Hard-coded colors replaced by `var(--token)` strings in the Recharts and SVG props |
| `frontend/src/ui/Sidebar.tsx`, `Sidebar.module.css`, `Sidebar.test.tsx` | The switch under the date panel |
| `docs/STATUS.md` | A dark mode entry when done |
| `docs/spec.md` | Already updated on this branch. Checked again at the end against what was built |

New tokens in light mode, at today's values, roughly: white text on fills (`--on-fill`), the inverse surface for toasts and tooltips (`--inverse`, `--on-inverse`), the backdrop (`--scrim`), the pipeline's translucent panel overlays, the hover shades of the primary and destructive buttons, the extra soft greys (`#F7FAFA`, `#E2EAEC`, `#E2E8EA`), the column tints of each stage, and the shadows. The exact list comes from the code in phase 1.

## Order of work

### Phase 0: light-mode baseline

1. Before touching any file, take full-page screenshots of every address (`/`, `/organizations`, `/contacts`, `/deals`, `/pipeline` and one record page of each kind) in light mode at 1440 × 900. Use a temporary Playwright spec with `toHaveScreenshot`, kept outside the repo in the scratchpad. It isn't committed, because screenshot baselines differ between macOS and CI's Linux.

### Phase 1: every color becomes a token, light mode unchanged

1. Add the missing light tokens to `tokens.css` at their exact current values.
2. Replace every color value in the CSS modules, `global.css` and the three chart files with its token.
3. Add `tokens.test.ts` with the guard that no file under `frontend/src` except `tokens.css` holds a color value. It must fail before step 2 and pass after it.
4. Run the phase 0 screenshots again. There must be no pixel difference. Run `npm run check:quick`.

Doing this before any dark value exists means a light-mode difference can only come from the migration.

### Phase 2: dark values

1. Add the `:root[data-theme="dark"]` block to `tokens.css` with every value from the spec's Colors section, plus `color-scheme: dark` so scrollbars and the browser's own controls darken too.
2. Choose the dark values the spec leaves to the build: the stage column tints, translucent overlays, scrim, shadows and button hover shades. They must keep text on them at 4.5:1 or more.
3. Extend `tokens.test.ts`: both modes define the same color tokens, and every text and background pair meets its contrast in both modes.
4. Try dark mode by setting `data-theme` by hand in the browser, and look at every section, the form panel, a confirm dialog, a menu, the date picker in all its states, a toast and an error toast, the tooltip on each chart, a card while dragging, a late card, overdue and due-today follow-ups, an empty state and the focus rings. Fix anything still light.

### Phase 3: the switch and remembering it

1. Write `theme.ts` and its tests.
2. Add the inline script to `index.html`. It reads the same key as `theme.ts` and sets `data-theme` and `color-scheme` before the CSS loads, so the browser's default canvas is already dark and light mode never flashes.
3. Write `ModeSwitch` and its tests, and put it under the date panel in the sidebar. Its state starts from `<html>`, so it agrees with what the inline script set.
4. Run the phase 0 screenshots in light mode again. The only difference allowed is the switch at the bottom of the sidebar.

### Phase 4: proof and wrap-up

1. Write `e2e/mode.spec.ts`.
2. Save the four screenshots in `docs/changes/dark-mode/`, at 1440 × 900 with the sample data.
3. Check `docs/spec.md` against what was built and fix any difference.
4. Run `npm run check` until it passes, then update `docs/STATUS.md`.

## Risks

1. **Light mode drifts during the token migration.** About 76 color values move. *Mitigation:* phase 1 happens before any dark value exists, and the phase 0 screenshots must match with zero pixel difference.
2. **CSS variables in Recharts and SVG props.** Chrome resolves `var()` in SVG fill and stroke attributes, and Recharts passes color strings through, so charts should follow the mode without re-rendering. *If something doesn't* (a gradient stop, an active dot or a legend that copies the color), fall back to a small hook that reads the token with `getComputedStyle` and re-renders when the mode changes. Phase 2's look at every chart tooltip and dot will show it.
3. **A flash of light mode on load.** In development, Vite injects the CSS from JavaScript, so the page is briefly drawn before the tokens exist. *Mitigation:* the inline script sets `color-scheme: dark` as well, so that brief moment is the browser's dark canvas, not white, with no color value written outside `tokens.css`. An end-to-end test proves the script alone sets the mode.
4. **The storage key is written in two places**, `index.html` and `theme.ts`, because the inline script runs before any module. *Mitigation:* the end-to-end reload tests fail if the two disagree. A comment in each names the other.
5. **The date picker's own stylesheet.** react-datepicker brings light colors for many day states. *Mitigation:* phase 2 step 4 goes through each state in dark mode, and the overrides stay in `global.css` using tokens.
6. **Local storage can't be read** (blocked or full). *Mitigation:* `theme.ts` and the inline script catch the error and use light mode, and saving fails quietly. A unit test covers it.
7. **The color guard flags things that aren't colors**, such as a `#` in a selector or an id. *Mitigation:* it looks only for color values (`#` followed by 3, 4, 6 or 8 hex digits in a value, `rgb(`, `rgba(`, `hsl(`, and the named colors used today) and skips test files. Light and dark only differ through tokens, so the test checks the rule rather than how any component is built.
8. **Shadows don't show on black panels.** The brand asks for black panels on a darker page, so panels stand apart by color alone. Accepted, as concern 15 describes. The screenshots will show whether it reads well.

## Proof

### Unit tests (Vitest)

`theme.test.ts`
- Reads light mode when nothing is saved.
- Reads dark mode after saving dark, and light after saving light.
- Reads light mode when the saved value is anything else.
- Reads light mode, and saving doesn't throw, when local storage throws.
- Applying a mode sets `data-theme` and `color-scheme` on `<html>`.

`ModeSwitch.test.tsx`
- Shows a switch named "Dark mode", off when the page is light.
- Starts on when `<html>` is already dark.
- A click turns it on, makes the page dark and saves dark; a second click turns everything back to light.
- Space and Enter toggle it from the keyboard.

`Sidebar.test.tsx`
- The sidebar shows the "Dark mode" switch below today's date.

`tokens.test.ts`
- The light and dark blocks define the same color tokens.
- In both modes, text, muted text and each small-text color reach 4.5:1 on the panel, the page, the secondary fill and the alert and due-today backgrounds. Every stage and status badge reaches 4.5:1 for its text on its fill, except Negotiation, where white bold text on Cerulean stays at 3.96:1 as concern 10 allows.
- No file under `frontend/src` other than `tokens.css` holds a color value.

All existing unit tests still pass, and coverage stays at 80% or more.

### End-to-end tests (Playwright, `e2e/mode.spec.ts`)

1. **Starts light:** in a fresh browser the switch is off and the page background is `#F0F4F5`.
2. **Dark on every section:** after turning the switch on, the page is `#04232E` and panels are `#000000` on the dashboard, Organizations, Contacts, Deals, the Pipeline and a record page, and the switch stays on. The form panel and a confirm dialog are black, and the chart axis labels use the dark muted color.
3. **Remembered after a reload:** after a reload, the page is still dark and the switch is on.
4. **No flash:** with the app's JavaScript blocked, a reload still gives `<html>` the dark mode, which proves the inline script sets it before the page is drawn. The blocked request is allowed through the fixture's `allowProblem`.
5. **Back to light:** turning the switch off and reloading gives light mode.
6. **Keyboard:** the switch can be reached with Tab and toggled with Space.

All existing end-to-end tests still pass in light mode, the default, and none of them logs a console error.

### Other proof

- The phase 0 screenshots match after phase 1 with zero pixel difference, and after phase 3 differ only in the switch.
- `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png` are in `docs/changes/dark-mode/`.
- `npm run check` passes.
