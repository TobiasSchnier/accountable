import type { Stage, Status } from "../rules";
import styles from "./Badge.module.css";

export function StageBadge({ stage, small = false }: { stage: Stage; small?: boolean }) {
  return (
    <span className={`${styles.badge} ${styles[`stage${stage}`]}${small ? ` ${styles.small}` : ""}`}>{stage}</span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`${styles.badge} ${styles[`status${status}`]}`}>{status}</span>;
}

export function LateBadge() {
  return <span className={`${styles.badge} ${styles.late}`}>Late</span>;
}
