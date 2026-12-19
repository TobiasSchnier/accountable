import { Link } from "react-router";
import { EntryIcon } from "../activities/EntryIcon";
import type { TimelineEntry } from "../activities/queries";
import { formatDateTime } from "../format";
import { addedByName } from "../people";
import { StageBadge } from "../ui/Badge";
import { Panel } from "../ui/Panel";
import styles from "./Dashboard.module.css";

/** The 10 most recent entries of any kind, as a timeline. */
export function RecentActivity({ entries }: { entries: TimelineEntry[] }) {
  return (
    <Panel title="Recent activity">
      {entries.length === 0 ? <p className="muted">Nothing logged yet.</p> : null}
      <ol className={styles.tl} data-testid="recent-activity">
        {entries.map((entry) => (
          <li key={entry.id} className={styles.ev}>
            <EntryIcon type={entry.type} />
            <div>
              <div className={styles.evText}>
                {entry.type === "stage_change" && entry.from_stage && entry.to_stage ? (
                  <span className={styles.evStage}>
                    <span className="sr-only">Moved from </span>
                    <StageBadge stage={entry.from_stage} small />
                    <span aria-hidden>→</span>
                    <span className="sr-only"> to </span>
                    <StageBadge stage={entry.to_stage} small />
                  </span>
                ) : (
                  entry.description
                )}
              </div>
              <div className={styles.evMeta}>
                {entry.deal_id ? (
                  <Link className="link" to={`/deals/${entry.deal_id}`}>
                    {entry.deal_name}
                  </Link>
                ) : (
                  <Link className="link" to={`/contacts/${entry.contact_id}`}>
                    {entry.contact_name}
                  </Link>
                )}
                {" · "}
                <span className="mono">{formatDateTime(entry.occurred_at)}</span>
                {` · ${addedByName(entry.created_by)}`}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
