import { Link } from "react-router";
import { Briefcase, User } from "lucide-react";
import { format } from "date-fns";
import { useMarkDone, type TimelineEntry } from "../activities/queries";
import { formatDate, parseDate } from "../format";
import { Panel } from "../ui/Panel";
import { toast } from "../ui/Toasts";
import type { Dashboard } from "./queries";
import styles from "./Dashboard.module.css";

const GROUPS = [
  { key: "overdue", label: "Overdue" },
  { key: "today", label: "Today" },
  { key: "upcoming", label: "Upcoming" },
] as const;

/** Every follow-up not yet done, in three groups, in a panel that scrolls. */
export function FollowUps({ followUps }: { followUps: Dashboard["follow_ups"] }) {
  const total = followUps.overdue.length + followUps.today.length + followUps.upcoming.length;
  return (
    <Panel
      title="Follow-ups"
      meta={
        <span data-testid="follow-ups-meta">
          {followUps.overdue.length > 0 ? <b className={styles.alert}>{followUps.overdue.length} overdue</b> : null}
          {followUps.overdue.length > 0 ? " · " : null}
          {total} to do
        </span>
      }
    >
      <div className={styles.followUps}>
        {total === 0 ? (
          <p className="muted">Nothing to follow up. Follow-ups you log on contacts and deals show here.</p>
        ) : null}
        {GROUPS.map(({ key, label }) =>
          followUps[key].length > 0 ? (
            <section key={key} aria-label={label} data-group={key}>
              <h3 className={styles.groupLabel}>
                {label} · {followUps[key].length}
              </h3>
              <ul className={styles.fuList}>
                {followUps[key].map((entry) => (
                  <FollowUpRow key={entry.id} entry={entry} tone={key} />
                ))}
              </ul>
            </section>
          ) : null,
        )}
      </div>
    </Panel>
  );
}

function FollowUpRow({ entry, tone }: { entry: TimelineEntry; tone: "overdue" | "today" | "upcoming" }) {
  const markDone = useMarkDone();
  const due = parseDate(entry.follow_up_date!);

  async function done() {
    try {
      await markDone.mutateAsync({ id: entry.id, done: true });
      toast("Follow-up marked done.");
    } catch {
      toast.error("Couldn't mark the follow-up done. Try again.");
    }
  }

  return (
    <li className={`${styles.fu} ${tone === "overdue" ? styles.fuOver : tone === "today" ? styles.fuToday : ""}`}>
      <div className={styles.chip} aria-label={formatDate(entry.follow_up_date)}>
        <b>{format(due, "dd")}</b>
        <span>{format(due, "MMM")}</span>
      </div>
      <div className={styles.fuBody}>
        <div className={styles.fuText}>{entry.description}</div>
        {entry.deal_id ? (
          <Link className={styles.fuLink} to={`/deals/${entry.deal_id}`}>
            <Briefcase size={12} aria-hidden />
            {entry.deal_name}
          </Link>
        ) : entry.contact_id ? (
          <Link className={styles.fuLink} to={`/contacts/${entry.contact_id}`}>
            <User size={12} aria-hidden />
            {entry.contact_name}
          </Link>
        ) : null}
      </div>
      <button
        type="button"
        role="checkbox"
        aria-checked={false}
        className={styles.tick}
        aria-label={`Mark done: ${entry.description}`}
        data-tip="Mark done"
        onClick={done}
        disabled={markDone.isPending}
      />
    </li>
  );
}
