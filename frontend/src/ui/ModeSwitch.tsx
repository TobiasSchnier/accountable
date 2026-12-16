import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { applyMode, saveMode, shownMode } from "../theme";
import styles from "./ModeSwitch.module.css";

/** The light and dark mode switch. It starts from what <html> shows, which the inline script in index.html set. */
export function ModeSwitch() {
  const [mode, setMode] = useState(shownMode);
  const dark = mode === "dark";

  function toggle() {
    const next = dark ? "light" : "dark";
    applyMode(next);
    saveMode(next);
    setMode(next);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      data-tip="Dark mode"
      className={styles.switch}
      onClick={toggle}
    >
      <span className={styles.knob} aria-hidden />
      <Sun size={14} aria-hidden className={styles.sun} />
      <Moon size={14} aria-hidden className={styles.moon} />
    </button>
  );
}
