import { useState } from "react";
import { Link } from "react-router";
import { Check, FileText, Briefcase, Mail, Phone } from "lucide-react";
import { formatDate, formatDateTime, todayISO } from "../format";
import { addedByName } from "../people";
import { isOverdue, type LoggedType } from "../rules";
import { StageBadge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { Menu } from "../ui/Menu";
import { Panel } from "../ui/Panel";
import { LoadError, Loading } from "../ui/States";
import { toast } from "../ui/Toasts";
import { ActivityForm } from "./ActivityForm";
import { EntryIcon } from "./EntryIcon";
import { useDeleteActivity, useMarkDone, useTimeline, type Target, type TimelineEntry } from "./queries";
import styles from "./Timeline.module.css";

const LOG_BUTTONS = [
  { type: "note", label: "Log note", icon: FileText },
  { type: "call", label: "Log call", icon: Phone },
  { type: "email", label: "Log email", icon: Mail },
] as const;

/** Everything that happened with a contact or a deal, newest first, with a bar to log more. */
export function Timeline(target: Target) {
  const { data, isPending, isError } = useTimeline(target);
  const [form, setForm] = useState<{ type: LoggedType; activity?: TimelineEntry } | null>(null);
  const [deleting, setDeleting] = useState<TimelineEntry | null>(null);
  const remove = useDeleteActivity();
  const onContact = target.contactId !== undefined;

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.id);
      toast(`${deleting.type === "call" ? "Call" : deleting.type === "email" ? "Email" : "Note"} deleted.`);
    } catch {
      toast.error("Couldn't delete the activity. Try again.");
    }
    setDeleting(null);
  }

  return (
    <Panel title="Timeline" meta={data ? `${data.length} ${data.length === 1 ? "entry" : "entries"}` : undefined}>
      <div className={styles.logBar}>
        <span className={styles.logLabel}>Log activity</span>
        {LOG_BUTTONS.map(({ type, label, icon }) => (
          <Button key={type} icon={icon} onClick={() => setForm({ type })}>
            {label}
          </Button>
        ))}
      </div>
      {isPending ? (
        <Loading />
      ) : isError ? (
        <LoadError what="timeline" />
      ) : data.length === 0 ? (
        <p className={styles.empty}>Nothing logged yet.</p>
      ) : (
        <ol className={styles.list}>
          {data.map((entry) => (
            <Entry
              key={entry.id}
              entry={entry}
              showDeal={onContact}
              onEdit={() => setForm({ type: entry.type as LoggedType, activity: entry })}
              onDelete={() => setDeleting(entry)}
            />
          ))}
        </ol>
      )}
      {form ? (
        <ActivityForm type={form.type} activity={form.activity} target={target} onClose={() => setForm(null)} />
      ) : null}
      {deleting ? (
        <ConfirmDialog
          title={`Delete this ${deleting.type}?`}
          confirmLabel={`Delete ${deleting.type}`}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
          busy={remove.isPending}
        >
          <p>
            "{deleting.description}" will be deleted{deleting.follow_up_date ? ", along with its follow-up" : ""}.
          </p>
        </ConfirmDialog>
      ) : null}
    </Panel>
  );
}

type EntryProps = { entry: TimelineEntry; showDeal: boolean; onEdit: () => void; onDelete: () => void };

function Entry({ entry, showDeal, onEdit, onDelete }: EntryProps) {
  const source =
    showDeal && entry.deal_id ? (
      <Link className={styles.source} to={`/deals/${entry.deal_id}`}>
        <Briefcase size={12} aria-hidden />
        {entry.deal_name}
      </Link>
    ) : null;

  if (entry.type === "stage_change" && entry.from_stage && entry.to_stage) {
    return (
      <li className={`${styles.entry} ${styles.stage}`}>
        <EntryIcon type="stage_change" size={24} />
        <div className={styles.body}>
          <div className={styles.stageLine}>
            Moved from <StageBadge stage={entry.from_stage} /> to <StageBadge stage={entry.to_stage} />
          </div>
          <div className={styles.meta}>
            {source}
            <WhenAndWho entry={entry} />
          </div>
        </div>
      </li>
    );
  }

  return (
    <li className={styles.entry}>
      <EntryIcon type={entry.type} />
      <div className={styles.body}>
        <div className={styles.text}>{entry.description}</div>
        <div className={styles.meta}>
          {source}
          <WhenAndWho entry={entry} />
        </div>
        {entry.follow_up_date ? <FollowUp entry={entry} /> : null}
      </div>
      <Menu
        label={`Actions for this ${entry.type}`}
        items={[
          { label: "Edit", onSelect: onEdit },
          { label: "Delete", onSelect: onDelete, danger: true },
        ]}
      />
    </li>
  );
}

/** Such as "13.12.2026 14:30 · Dana Ortiz". */
function WhenAndWho({ entry }: { entry: TimelineEntry }) {
  return (
    <span>
      <span className="mono">{formatDateTime(entry.occurred_at)}</span> · {addedByName(entry.created_by)}
    </span>
  );
}

function FollowUp({ entry }: { entry: TimelineEntry }) {
  const markDone = useMarkDone();
  const overdue = isOverdue(entry, todayISO());
  const due = formatDate(entry.follow_up_date);

  async function toggle() {
    try {
      await markDone.mutateAsync({ id: entry.id, done: !entry.done });
      toast(entry.done ? "Follow-up is open again." : "Follow-up marked done.");
    } catch {
      toast.error("Couldn't update the follow-up. Try again.");
    }
  }

  return (
    <div className={`${styles.followUp} ${overdue ? styles.overdue : ""} ${entry.done ? styles.done : ""}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={entry.done}
        aria-label={entry.done ? `Follow-up due ${due} is done. Mark not done` : `Mark follow-up due ${due} done`}
        className={styles.tick}
        onClick={toggle}
        disabled={markDone.isPending}
      >
        {entry.done ? <Check size={12} aria-hidden strokeWidth={3} /> : null}
      </button>
      <span>
        Follow-up <span className="mono">{due}</span>
        {overdue ? " · overdue" : entry.done ? " · done" : ""}
      </span>
    </div>
  );
}
