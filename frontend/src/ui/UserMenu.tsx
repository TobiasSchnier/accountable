import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { LogOut, Monitor, Moon, Sun } from "lucide-react";
import { useSession } from "../auth/session";
import { chooseTheme, readTheme, type Theme } from "../theme";
import styles from "./UserMenu.module.css";

const THEMES: { theme: Theme; label: string; icon: typeof Sun }[] = [
  { theme: "light", label: "Light", icon: Sun },
  { theme: "dark", label: "Dark", icon: Moon },
  { theme: "system", label: "System", icon: Monitor },
];

/** Your initials in the top bar. They open a menu with your name and email, the theme and Sign out. */
export function UserMenu() {
  const { person, signOut } = useSession();
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(readTheme);

  useEffect(() => {
    if (!open) return;
    // When it opens, the first item has the focus, so the arrow keys work at once.
    items(menu.current)[0]?.focus();
    function onMouseDown(event: MouseEvent) {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [open]);

  if (!person) return null;

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  function choose(next: Theme) {
    chooseTheme(next);
    setTheme(next);
    close();
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const all = items(menu.current);
    const at = all.indexOf(document.activeElement as HTMLElement);
    const moves: Record<string, number> = {
      ArrowDown: (at + 1) % all.length,
      ArrowRight: (at + 1) % all.length,
      ArrowUp: (at - 1 + all.length) % all.length,
      ArrowLeft: (at - 1 + all.length) % all.length,
      Home: 0,
      End: all.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      all[moves[event.key]]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div className={styles.wrap} ref={wrap}>
      <button
        ref={button}
        type="button"
        className={styles.initials}
        aria-label={person.name}
        title={person.name}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={() => setOpen((was) => !was)}
      >
        {person.initials}
      </button>
      {open ? (
        <div
          ref={menu}
          id={`${id}-menu`}
          role="menu"
          aria-label="User menu"
          className={styles.menu}
          tabIndex={-1}
          onKeyDown={onMenuKeyDown}
        >
          <div className={styles.who}>
            <div className={styles.name}>{person.name}</div>
            <div className={styles.email}>{person.email}</div>
          </div>
          <div role="group" aria-labelledby={`${id}-theme`} className={styles.section}>
            <div id={`${id}-theme`} className={styles.label}>
              Theme
            </div>
            <div className={styles.themes}>
              {THEMES.map(({ theme: choice, label, icon: Icon }) => (
                <button
                  key={choice}
                  type="button"
                  role="menuitemradio"
                  aria-checked={theme === choice}
                  tabIndex={-1}
                  className={`${styles.theme} ${theme === choice ? styles.chosen : ""}`}
                  onClick={() => choose(choice)}
                >
                  <Icon size={14} aria-hidden />
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button type="button" role="menuitem" tabIndex={-1} className={styles.signOut} onClick={() => void signOut()}>
            <LogOut size={16} aria-hidden />
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

function items(menu: HTMLElement | null): HTMLElement[] {
  return Array.from(menu?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
}
