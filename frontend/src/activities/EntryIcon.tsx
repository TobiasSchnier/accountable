import { ArrowRight, FileText, Mail, Phone } from "lucide-react";
import type { ActivityType } from "../rules";
import styles from "./EntryIcon.module.css";

const ICONS = { note: FileText, call: Phone, email: Mail, stage_change: ArrowRight };
const NAMES = { note: "Note", call: "Call", email: "Email", stage_change: "Stage change" };

/** The round icon for an activity's type, as the mockup draws it. */
export function EntryIcon({ type, size = 28 }: { type: ActivityType; size?: number }) {
  const Icon = ICONS[type];
  return (
    <span className={`${styles.icon} ${styles[type]}`} style={{ width: size, height: size }} title={NAMES[type]}>
      <Icon size={Math.round(size / 2)} aria-hidden />
      <span className="sr-only">{NAMES[type]}</span>
    </span>
  );
}
