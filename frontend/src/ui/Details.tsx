import type { ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "./Button";
import { Panel } from "./Panel";
import styles from "./Details.module.css";

type Props = {
  title?: string;
  rows: [label: string, value: ReactNode][];
  onEdit: () => void;
  onDelete: () => void;
  editLabel: string;
  deleteLabel: string;
  children?: ReactNode;
};

/** The left-hand panel of a record page: every field, with Edit and Delete. */
export function DetailsPanel({ title = "Details", rows, onEdit, onDelete, editLabel, deleteLabel, children }: Props) {
  return (
    <Panel title={title}>
      {children}
      <dl className={styles.list}>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <dt>{label}</dt>
            <dd>
              {value === null || value === undefined || value === "" ? <span className="muted">Not set</span> : value}
            </dd>
          </div>
        ))}
      </dl>
      <div className={styles.actions}>
        <Button icon={Pencil} onClick={onEdit}>
          {editLabel}
        </Button>
        <Button icon={Trash2} className={styles.delete} onClick={onDelete}>
          {deleteLabel}
        </Button>
      </div>
    </Panel>
  );
}

export function RecordLayout({ children }: { children: ReactNode }) {
  return <div className={styles.layout}>{children}</div>;
}

export function Stack({ children }: { children: ReactNode }) {
  return <div className={styles.stack}>{children}</div>;
}

/** A short list of linked records inside a panel. */
export function LinkedList({ children, empty }: { children: ReactNode[]; empty: string }) {
  if (children.length === 0) return <p className={styles.empty}>{empty}</p>;
  return <ul className={styles.linked}>{children}</ul>;
}

export const linkedRowClass = styles.linkedRow;
