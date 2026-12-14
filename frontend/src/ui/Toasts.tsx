import { useSyncExternalStore } from "react";
import styles from "./Toasts.module.css";

type Toast = { id: number; text: string; tone: "info" | "error" };

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

function show(text: string, tone: Toast["tone"]) {
  const id = nextId++;
  toasts = [...toasts.slice(-3), { id, text, tone }];
  emit();
  setTimeout(() => dismiss(id), tone === "error" ? 7000 : 3500);
}

/** Short messages in the bottom right, such as "Deal saved." They never block a click: pointer events pass through. */
export const toast = Object.assign((text: string) => show(text, "info"), {
  error: (text: string) => show(text, "error"),
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function Toasts() {
  const items = useSyncExternalStore(subscribe, () => toasts);
  return (
    <div className={styles.stack} role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`${styles.toast} ${t.tone === "error" ? styles.error : ""}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
