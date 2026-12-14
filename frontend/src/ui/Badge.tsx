import type { Stage, Status } from "../rules";
import styles from "./Badge.module.css";

export function StageBadge({ stage }: { stage: Stage }) {
  return <span className={`${styles.badge} ${styles[`stage${stage}`]}`}>{stage}</span>;
}

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`${styles.badge} ${styles[`status${status}`]}`}>{status}</span>;
}

export function LateBadge() {
  return <span className={`${styles.badge} ${styles.late}`}>Late</span>;
}
