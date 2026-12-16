import { useEffect, useEffectEvent } from "react";

/**
 * Listens for keys on the whole page while a modal is open. The page behind a modal is out of
 * reach, so every key belongs to it, even when focus was lost to a click on the backdrop. It
 * listens in the capture phase, as dialog libraries do, so the modal sees a key before the field
 * with focus acts on it: an open date picker is still open when Esc reaches the modal.
 */
export function useModalKeys(onKeyDown: (event: KeyboardEvent) => void) {
  const handleKeyDown = useEffectEvent(onKeyDown);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    document.addEventListener("keydown", listener, true);
    return () => document.removeEventListener("keydown", listener, true);
  }, []);
}

/** Keeps Tab and Shift+Tab cycling through the controls in `container`. */
export function keepFocusInside(event: KeyboardEvent, container: HTMLElement | null) {
  if (!container) return;
  const focusable = [
    ...container.querySelectorAll<HTMLElement>(
      "a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex='-1'])",
    ),
  ].filter((el) => el.offsetParent !== null || el === document.activeElement);
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const outside = !container.contains(document.activeElement);
  if (event.shiftKey && (outside || document.activeElement === first)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (outside || document.activeElement === last)) {
    event.preventDefault();
    first.focus();
  }
}
