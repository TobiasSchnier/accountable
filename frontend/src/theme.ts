export type Mode = "light" | "dark";

// The inline script in index.html reads the same key, before any module runs.
const STORAGE_KEY = "accountable-mode";

/** The saved mode. Anything else, or storage that can't be read, means light mode. */
export function readMode(): Mode {
  try {
    return localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** Saves the mode. If storage is blocked or full, the mode still applies until the next reload. */
export function saveMode(mode: Mode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Nothing to do: the choice just isn't remembered.
  }
}

/** Switches the page to the mode: tokens.css reads data-theme, and color-scheme darkens the browser's own controls. */
export function applyMode(mode: Mode): void {
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
}

/** The mode the page shows now, as the inline script or the switch last set it. */
export function shownMode(): Mode {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
