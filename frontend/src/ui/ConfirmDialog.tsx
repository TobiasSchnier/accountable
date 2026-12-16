import { useEffect, useEffectEvent, useRef, type ReactNode } from "react";
import { Button } from "./Button";
import { keepFocusInside, useModalKeys } from "./modal";
import styles from "./ConfirmDialog.module.css";

type Props = {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
};

/** Asks before something final, such as deleting. */
export function ConfirmDialog({ title, children, confirmLabel, onConfirm, onCancel, busy }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    return () => before?.focus?.();
  }, []);

  useModalKeys((event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
    } else if (event.key === "Tab") {
      keepFocusInside(event, ref.current);
    }
  });

  // A press anywhere outside the dialog cancels, as in the menus.
  const cancel = useEffectEvent(onCancel);
  useEffect(() => {
    const cancelOnPressOutside = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) cancel();
    };
    document.addEventListener("mousedown", cancelOnPressOutside);
    return () => document.removeEventListener("mousedown", cancelOnPressOutside);
  }, []);

  return (
    <div className={styles.backdrop}>
      <div
        ref={ref}
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
      >
        <h2 id="confirm-title" className={styles.title}>
          {title}
        </h2>
        <div id="confirm-body" className={styles.body}>
          {children}
        </div>
        <div className={styles.buttons}>
          <Button onClick={onCancel}>Cancel</Button>
          <Button variant="danger" onClick={onConfirm} disabled={busy}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
