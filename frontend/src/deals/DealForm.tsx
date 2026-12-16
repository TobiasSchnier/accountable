import { useState } from "react";
import { addMonths, format } from "date-fns";
import type { FieldErrors } from "../api";
import { useOrganizations } from "../organizations/queries";
import { PROBABILITY, STAGES, isOpen, type Stage } from "../rules";
import { todayISO } from "../format";
import { DateField } from "../ui/DateField";
import { Field, inputClass } from "../ui/Field";
import { SlideOver } from "../ui/SlideOver";
import { checkName, useForm } from "../ui/forms";
import { useMainContact } from "./mainContact";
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
  const [touched, setTouched] = useState<Touched>({ probability: false, close_date: false });
  const organizations = useOrganizations().data ?? [];
  const mainContact = useMainContact(form, deal);
  const mutation = useSaveDeal();
  const { values, set, setValues, errors } = form;
  const newOrganizationName = organizations.find((o) => o.id === values.organization_id)?.name;

  function changeStage(stage: Stage) {
    setValues((v) => withStage(v, stage, { initial, deal, touched }));
  }

  /** A value typed by hand, which a change of stage then leaves alone. */
  function setByHand<K extends keyof Touched>(key: K, value: DealInput[K]) {
    setTouched((t) => ({ ...t, [key]: true }));
    set(key, value);
  }

  async function submit() {
    if (!form.check(validate(values))) return;
    const saved = await form.save(() => mutation.mutateAsync({ id: deal?.id, input: values }), "deal");
    if (saved) {
      onSaved?.(saved);
      onClose();
    }
  }

  return (
    <SlideOver
      title={deal ? "Edit deal" : "New deal"}
      onClose={onClose}
      onSubmit={submit}
      saving={mutation.isPending}
      error={form.formError}
    >
      <Field label="Name" error={errors.name}>
        {(p) => (
          <input {...p} className={inputClass} value={values.name} onChange={(e) => set("name", e.target.value)} />
        )}
      </Field>
      <Field label="Organization" error={errors.organization_id}>
        {(p) => (
          <select
            {...p}
            className={inputClass}
            value={values.organization_id ?? ""}
            onChange={(e) => mainContact.changeOrganization(idValue(e.target.value))}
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
        hint={contactHint(values.organization_id, mainContact.choices.length)}
      >
        {(p) => (
          <select
            {...p}
            className={inputClass}
            value={values.contact_id ?? ""}
            disabled={values.organization_id === null}
            onChange={(e) => mainContact.changeContact(idValue(e.target.value))}
          >
            <option value="">No main contact</option>
            {mainContact.choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      {mainContact.cleared ? (
        <div className={styles.warning} role="alert">
          {mainContact.cleared.name} isn't at {newOrganizationName ?? "this organization"}, so saving will clear the
          main contact.
        </div>
      ) : null}
      <div className={styles.pair}>
        <Field label="Stage" error={errors.stage}>
          {(p) => (
            <select
              {...p}
              className={inputClass}
              value={values.stage}
              onChange={(e) => changeStage(e.target.value as Stage)}
            >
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
              onChange={(e) => setByHand("probability", numberValue(e.target.value))}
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
        <Field
          label={isOpen(values.stage) ? "Expected close date" : "Close date"}
          optional={isOpen(values.stage)}
          error={errors.close_date}
        >
          {(p) => <DateField {...p} value={values.close_date} onChange={(value) => setByHand("close_date", value)} />}
        </Field>
      </div>
    </SlideOver>
  );
}

type Touched = { probability: boolean; close_date: boolean };

type StageContext = { initial: DealInput; deal: Deal | undefined; touched: Touched };

/**
 * The stage rules, as the server applies them, so the form shows what will be saved. Going back to
 * the stage the form opened with brings back the values it opened with. Values typed by hand stay.
 */
function withStage(values: DealInput, stage: Stage, { initial, deal, touched }: StageContext): DealInput {
  return {
    ...values,
    stage,
    probability: touched.probability ? values.probability : probabilityFor(stage, initial),
    close_date: touched.close_date ? values.close_date : closeDateFor(stage, initial, deal),
  };
}

function probabilityFor(stage: Stage, initial: DealInput): number | null {
  return stage === initial.stage ? initial.probability : PROBABILITY[stage];
}

function closeDateFor(stage: Stage, initial: DealInput, deal: Deal | undefined): string | null {
  if (stage === initial.stage) return initial.close_date;
  if (!isOpen(stage)) return todayISO();
  // Between open stages the stored date stays as it is, even when there is none, as on the board.
  if (deal) return isOpen(deal.stage) ? deal.close_date : null;
  return isOpen(initial.stage) ? initial.close_date : suggestedCloseDate();
}

function validate(values: DealInput): FieldErrors {
  const found = {
    name: checkName(values.name),
    organization_id: values.organization_id === null ? "Choose an organization." : undefined,
    value: checkValue(values.value),
    probability: checkProbability(values.probability),
    close_date: !isOpen(values.stage) && !values.close_date ? "Enter the date the deal was won or lost." : undefined,
  };
  return Object.fromEntries(Object.entries(found).filter((entry): entry is [string, string] => entry[1] !== undefined));
}

function checkValue(value: number | null): string | undefined {
  if (value === null || Number.isNaN(value)) return "Required.";
  if (value < 0) return "Must be 0 or more.";
  if (!Number.isInteger(value)) return "Enter a whole number.";
  return undefined;
}

function checkProbability(probability: number | null): string | undefined {
  if (probability === null || Number.isNaN(probability)) return "Required.";
  if (probability < 0) return "Must be 0 or more.";
  if (probability > 100) return "Must be 100 or less.";
  return undefined;
}

function contactHint(organizationId: number | null, choices: number): string | undefined {
  if (organizationId === null) return "Choose an organization first.";
  if (choices === 0) return "This organization has no contacts yet.";
  return undefined;
}

function numberValue(text: string): number | null {
  return text.trim() === "" ? null : Number(text);
}

function idValue(text: string): number | null {
  return text ? Number(text) : null;
}
