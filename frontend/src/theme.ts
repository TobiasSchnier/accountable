/** The choice in the user menu. System follows the device's light or dark setting (concern 14). */
export type Theme = "light" | "dark" | "system";

/** What the page shows. */
export type Mode = "light" | "dark";

// The inline script in index.html reads the same key, before any module runs. It kept the name from when
// there were only two modes, so a light or dark choice saved then is still read.
const STORAGE_KEY = "accountable-mode";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** The saved choice. No value, one it doesn't know, or storage that can't be read means System. */
export function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

/** Saves the choice. If storage is blocked or full, it still applies until the next reload. */
export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Nothing to do: the choice just isn't remembered.
  }
}

function darkQuery(): MediaQueryList | null {
  return typeof window.matchMedia === "function" ? window.matchMedia(DARK_QUERY) : null;
}

/** The device's setting, which System follows. */
export function systemMode(): Mode {
  return darkQuery()?.matches ? "dark" : "light";
}

export function modeFor(theme: Theme): Mode {
  return theme === "system" ? systemMode() : theme;
}

/** Switches the page to the mode: tokens.css reads data-theme, and color-scheme darkens the browser's own controls. */
export function applyMode(mode: Mode): void {
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
}

/** Saves the choice and shows it. */
export function chooseTheme(theme: Theme): void {
  saveTheme(theme);
  applyMode(modeFor(theme));
}

/** While System is chosen, follows the device's setting as it changes. Returns a function that stops. */
export function followSystem(): () => void {
  const query = darkQuery();
  if (!query) return () => {};
  const onChange = () => {
    if (readTheme() === "system") applyMode(systemMode());
  };
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
