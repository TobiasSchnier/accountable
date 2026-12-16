import { format } from "date-fns";
import { LOGGED_TYPES, type LoggedType } from "../rules";
import { DateField } from "../ui/DateField";
import { Field, inputClass } from "../ui/Field";
import { SlideOver } from "../ui/SlideOver";
import { capitalize, useForm } from "../ui/forms";
import { useSaveActivity, type ActivityInput, type Target, type TimelineEntry } from "./queries";
import styles from "./ActivityForm.module.css";

type Props = {
  activity?: TimelineEntry;
  type?: LoggedType;
  target: Target;
  onClose: () => void;
};

export function ActivityForm({ activity, type = "note", target, onClose }: Props) {
  const form = useForm<ActivityInput>({
    type: (activity?.type as LoggedType | undefined) ?? type,
    description: activity?.description ?? "",
    occurred_at: activity?.occurred_at ?? format(new Date(), "yyyy-MM-dd'T'HH:mm:00"),
    follow_up_date: activity?.follow_up_date ?? null,
    done: activity?.done ?? false,
  });
  const mutation = useSaveActivity();
  const { values, set, errors } = form;

  async function submit() {
    const found: Record<string, string> = {};
    if (!values.description.trim()) found.description = "Required.";
    if (!values.occurred_at) found.occurred_at = "Required.";
    if (!form.check(found)) return;
    const input = { ...values, done: values.follow_up_date ? values.done : false };
    const saved = await form.save(() => mutation.mutateAsync({ id: activity?.id, target, input }), values.type);
    if (saved) onClose();
  }

  return (
    <SlideOver
      title={activity ? `Edit ${values.type}` : `Log ${values.type}`}
      onClose={onClose}
      onSubmit={submit}
      saving={mutation.isPending}
      error={form.formError}
    >
      <div className={styles.types} role="radiogroup" aria-label="Type">
        {LOGGED_TYPES.map((t) => (
          <label key={t} className={values.type === t ? styles.on : undefined}>
            <input type="radio" name="type" value={t} checked={values.type === t} onChange={() => set("type", t)} />
            {capitalize(t)}
          </label>
        ))}
      </div>
      <Field label="Description" error={errors.description}>
        {(p) => (
          <textarea
            {...p}
            className={inputClass}
            rows={4}
            data-autofocus
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder={
              values.type === "call"
                ? "What was agreed?"
                : values.type === "email"
                  ? "What was sent or received?"
                  : "What happened?"
            }
          />
        )}
      </Field>
      <Field label="When" error={errors.occurred_at}>
        {(p) => <DateField {...p} withTime value={values.occurred_at} onChange={(v) => set("occurred_at", v)} />}
      </Field>
      <Field
        label="Follow-up date"
        optional
        error={errors.follow_up_date}
        hint="It shows on the dashboard until it's marked done."
      >
        {(p) => <DateField {...p} value={values.follow_up_date} onChange={(v) => set("follow_up_date", v)} />}
      </Field>
      {activity && values.follow_up_date ? (
        <label className={styles.done}>
          <input type="checkbox" checked={values.done} onChange={(e) => set("done", e.target.checked)} />
          Follow-up done
        </label>
      ) : null}
    </SlideOver>
  );
}
