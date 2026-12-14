import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button, IconButton } from "./Button";
import styles from "./SlideOver.module.css";

type Props = {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  saving?: boolean;
  submitLabel?: string;
  error?: string;
  children: ReactNode;
};

/** A form in a panel that slides in from the right. Ctrl+Enter or Cmd+Enter saves, Esc closes. */
export function SlideOver({ title, onClose, onSubmit, saving, submitLabel = "Save", error, children }: Props) {
  const panelRef = useRef<HTMLFormElement>(null);
  const titleId = `slide-over-${title.replace(/\W+/g, "-").toLowerCase()}`;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const first =
      panelRef.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      panelRef.current?.querySelector<HTMLElement>("input, select, textarea");
    first?.focus();
    return () => before?.focus?.();
  }, []);

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      // Let an open date picker close first.
      if ((event.target as HTMLElement).closest(".react-datepicker-wrapper") && document.querySelector(".react-datepicker-popper")) {
        return;
      }
      event.preventDefault();
      onClose();
    } else if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (!saving) onSubmit();
    } else if (event.key === "Tab") {
      keepFocusInside(event, panelRef.current);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!saving) onSubmit();
  }

  return (
    // Only Cancel, Close and Esc close the form, so a stray click beside it never loses what was typed.
    <div className={styles.backdrop}>
      <form
        ref={panelRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
        onSubmit={handleSubmit}
        noValidate
      >
        <header className={styles.head}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <IconButton label="Close" icon={X} onClick={onClose} tooltip="left" />
        </header>
        <div className={styles.body}>
          {error ? (
            <div className={styles.formError} role="alert">
              {error}
            </div>
          ) : null}
          {children}
        </div>
        <footer className={styles.foot}>
          <span className={styles.keys}>
            <kbd>{isMac() ? "⌘" : "Ctrl"}</kbd> <kbd>Enter</kbd> to save
          </span>
          <div className={styles.buttons}>
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Saving…" : submitLabel}
            </Button>
          </div>
        </footer>
      </form>
    </div>
  );
}

function isMac() {
  return typeof navigator !== "undefined" && /Mac/i.test(navigator.platform || navigator.userAgent);
}

export function keepFocusInside(event: React.KeyboardEvent, container: HTMLElement | null) {
  if (!container) return;
  const focusable = [
    ...container.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex='-1'])"),
  ].filter((el) => el.offsetParent !== null || el === document.activeElement);
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
