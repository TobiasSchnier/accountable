import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import { Search } from "lucide-react";
import { useSearch } from "./queries";
import { hitsOf, SearchResults, type Hit } from "./SearchResults";
import styles from "./Search.module.css";

// Long enough to skip a request per key while typing, short enough to feel immediate.
export const SEARCH_DELAY_MS = 150;

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Waits until `value` has stayed the same for `delay` ms. */
function useSettled(value: string, delay: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

/** The search box in the top bar. It finds organizations, contacts and deals by name. */
export function SearchBox() {
  const id = useId();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const settled = useSettled(text, SEARCH_DELAY_MS);
  const { data } = useSearch(settled);
  const shown = open && text.trim() !== "" && data !== undefined;
  const hits = shown ? hitsOf(data) : [];

  useOpenShortcut(input);
  useCloseOnClickOutside(wrap, open, () => setOpen(false));

  function openRecord(hit: Hit) {
    setText("");
    setOpen(false);
    input.current?.blur();
    navigate(hit.to);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (hits.length) setActive((i) => (i + (event.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length);
    } else if (event.key === "Enter" && hits[active]) {
      event.preventDefault();
      openRecord(hits[active]);
    }
  }

  return (
    <div className={styles.wrap} ref={wrap}>
      <Search size={16} aria-hidden className={styles.searchIcon} />
      <input
        ref={input}
        className={styles.input}
        type="search"
        role="combobox"
        aria-label="Search organizations, contacts and deals"
        aria-expanded={shown}
        aria-controls={`${id}-results`}
        aria-autocomplete="list"
        aria-activedescendant={shown && hits[active] ? `${id}-results-${active}` : undefined}
        placeholder="Search organizations, contacts and deals"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      <kbd className={styles.shortcut} aria-hidden>
        {isMac() ? "⌘K" : "Ctrl K"}
      </kbd>
      {shown ? (
        <SearchResults
          id={`${id}-results`}
          text={settled}
          results={data}
          active={active}
          onHover={setActive}
          onOpen={openRecord}
        />
      ) : null}
    </div>
  );
}

/** Ctrl+K, or Cmd+K on a Mac, puts the cursor in the box from anywhere, instead of Chrome's own shortcut. */
function useOpenShortcut(input: React.RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [input]);
}

function useCloseOnClickOutside(wrap: React.RefObject<HTMLDivElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    function onMouseDown(event: MouseEvent) {
      if (!wrap.current?.contains(event.target as Node)) close();
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [wrap, open, close]);
}
