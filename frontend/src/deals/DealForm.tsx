import { useState } from "react";
import { addMonths, format } from "date-fns";
import { useContacts } from "../contacts/queries";
import { useOrganizations } from "../organizations/queries";
import { PROBABILITY, STAGES, isOpen, type Stage } from "../rules";
import { todayISO } from "../format";
import { DateField } from "../ui/DateField";
import { Field, inputClass } from "../ui/Field";
import { SlideOver } from "../ui/SlideOver";
import { checkName, useForm } from "../ui/forms";
import { useSaveDeal, type Deal, type DealInput } from "./queries";
import styles from "./DealForm.module.css";

type Props = {
  deal?: Deal;
  /** Prefilled values for a new deal, such as the organization or the stage of a board column. */
  defaults?: Partial<DealInput>;
  onClose: () => void;
  onSaved?: (deal: Deal) => void;
};

function suggestedCloseDate(): string {
  return format(addMonths(new Date(), 1), "yyyy-MM-dd");
}

function initialValues(deal: Deal | undefined, defaults: Partial<DealInput> | undefined): DealInput {
  if (deal) {
    return {
      name: deal.name,
      organization_id: deal.organization_id,
      contact_id: deal.contact_id,
      stage: deal.stage,
      value: deal.value,
      probability: deal.probability,
      close_date: deal.close_date,
    };
  }
  const stage = defaults?.stage ?? "New";
  return {
    name: "",
    organization_id: null,
    contact_id: null,
    value: null,
    close_date: isOpen(stage) ? suggestedCloseDate() : todayISO(),
    ...defaults,
    stage,
    probability: defaults?.probability ?? PROBABILITY[stage],
  };
}

export function DealForm({ deal, defaults, onClose, onSaved }: Props) {
  const initial = initialValues(deal, defaults);
  const form = useForm<DealInput>(initial);
  const [touched, setTouched] = useState({ probability: false, close_date: false });
  const organizations = useOrganizations().data ?? [];
  const contacts = useContacts().data ?? [];
  const mutation = useSaveDeal();
  const { values, set, setValues, errors } = form;

  const organizationContacts = contacts
    .filter((c) => c.organization_id !== null && c.organization_id === values.organization_id)
    .sort((a, b) => a.name.localeCompare(b.name));
  const current = contacts.find((c) => c.id === values.contact_id);
  if (current && !organizationContacts.includes(current)) organizationContacts.unshift(current);

  // A contact cleared by a change of organization comes back when the organization fits them again.
  const [setAside, setSetAside] = useState<number | null>(null);

  // Concern 6: moving a deal to an organization its main contact isn't at clears the contact, and
  // the form says so. That's the stored contact, or one picked in this form before the change.
  const originalContact = deal?.contact_id ? contacts.find((c) => c.id === deal.contact_id) : undefined;
  const originalWillClear =
    !!deal &&
    !!originalContact &&
    values.organization_id !== deal.organization_id &&
    values.contact_id === null &&
    originalContact.organization_id !== values.organization_id;
  const clearedContact =
    (values.organization_id !== null && values.contact_id === null && setAside !== null ? contacts.find((c) => c.id === setAside) : undefined) ??
    (originalWillClear ? originalContact : undefined);
  const newOrganizationName = organizations.find((o) => o.id === values.organization_id)?.name;

  function changeOrganization(id: number | null) {
    const candidate = values.contact_id ?? setAside;
    const contact = contacts.find((c) => c.id === candidate);
    // The deal keeps a main contact who moved organization later, as long as the deal's organization doesn't change.
    const fits = !!contact && (contact.organization_id === id || (!!deal && contact.id === deal.contact_id && id === deal.organization_id));
    setValues((v) => ({ ...v, organization_id: id, contact_id: fits ? candidate : null }));
    setSetAside(fits ? null : candidate);
    form.clearErrors("organization_id", "contact_id");
  }

  function changeContact(id: number | null) {
    setSetAside(null);
    set("contact_id", id);
  }

  // The stage rules, as the server applies them, so the form shows what will be saved.
  // Going back to the stage the form opened with brings back the values it opened with.
  function changeStage(stage: Stage) {
    setValues((v) => {
      const next = { ...v, stage };
      if (!touched.probability) next.probability = stage === initial.stage ? initial.probability : PROBABILITY[stage];
      if (!touched.close_date) {
        if (stage === initial.stage) next.close_date = initial.close_date;
        else if (!isOpen(stage)) next.close_date = todayISO();
        // Between open stages the stored date stays as it is, even when there is none, as on the board.
        else if (deal) next.close_date = isOpen(deal.stage) ? deal.close_date : null;
        else next.close_date = isOpen(initial.stage) ? initial.close_date : suggestedCloseDate();
      }
      return next;
    });
  }

  function validate(): Record<string, string> {
    const found: Record<string, string> = {};
    const nameError = checkName(values.name);
    if (nameError) found.name = nameError;
    if (values.organization_id === null) found.organization_id = "Choose an organization.";
    if (values.value === null || Number.isNaN(values.value)) found.value = "Required.";
    else if (values.value < 0) found.value = "Must be 0 or more.";
    else if (!Number.isInteger(values.value)) found.value = "Enter a whole number.";
    if (values.probability === null || Number.isNaN(values.probability)) found.probability = "Required.";
    else if (values.probability < 0) found.probability = "Must be 0 or more.";
    else if (values.probability > 100) found.probability = "Must be 100 or less.";
    if (!isOpen(values.stage) && !values.close_date) found.close_date = "Enter the date the deal was won or lost.";
    return found;
  }

  async function submit() {
    if (!form.check(validate())) return;
    const saved = await form.save(() => mutation.mutateAsync({ id: deal?.id, input: values }), "deal");
    if (saved) {
      onSaved?.(saved);
      onClose();
    }
  }

  const numberValue = (text: string) => (text.trim() === "" ? null : Number(text));

  return (
    <SlideOver title={deal ? "Edit deal" : "New deal"} onClose={onClose} onSubmit={submit} saving={mutation.isPending} error={form.formError}>
      <Field label="Name" error={errors.name}>
        {(p) => <input {...p} className={inputClass} value={values.name} onChange={(e) => set("name", e.target.value)} />}
      </Field>
      <Field label="Organization" error={errors.organization_id}>
        {(p) => (
          <select
            {...p}
            className={inputClass}
            value={values.organization_id ?? ""}
            onChange={(e) => changeOrganization(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Choose an organization</option>
            {[...organizations]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
          </select>
        )}
      </Field>
      <Field
        label="Main contact"
        optional
        error={errors.contact_id}
        hint={values.organization_id === null ? "Choose an organization first." : organizationContacts.length === 0 ? "This organization has no contacts yet." : undefined}
      >
        {(p) => (
          <select
            {...p}
            className={inputClass}
            value={values.contact_id ?? ""}
            disabled={values.organization_id === null}
            onChange={(e) => changeContact(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">No main contact</option>
            {organizationContacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      {clearedContact ? (
        <div className={styles.warning} role="alert">
          {clearedContact.name} isn't at {newOrganizationName ?? "this organization"}, so saving will clear the main contact.
        </div>
      ) : null}
      <div className={styles.pair}>
        <Field label="Stage" error={errors.stage}>
          {(p) => (
            <select {...p} className={inputClass} value={values.stage} onChange={(e) => changeStage(e.target.value as Stage)}>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Probability (%)" error={errors.probability}>
          {(p) => (
            <input
              {...p}
              type="number"
              min={0}
              max={100}
              step={1}
              className={`${inputClass} mono`}
              value={values.probability ?? ""}
              onChange={(e) => {
                setTouched((t) => ({ ...t, probability: true }));
                set("probability", numberValue(e.target.value));
              }}
            />
          )}
        </Field>
      </div>
      <div className={styles.pair}>
        <Field label="Value (€)" error={errors.value}>
          {(p) => (
            <input
              {...p}
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              className={`${inputClass} mono`}
              value={values.value ?? ""}
              onChange={(e) => set("value", numberValue(e.target.value))}
            />
          )}
        </Field>
        <Field label={isOpen(values.stage) ? "Expected close date" : "Close date"} optional={isOpen(values.stage)} error={errors.close_date}>
          {(p) => (
            <DateField
              {...p}
              value={values.close_date}
              onChange={(value) => {
                setTouched((t) => ({ ...t, close_date: true }));
                set("close_date", value);
              }}
            />
          )}
        </Field>
      </div>
    </SlideOver>
  );
}
