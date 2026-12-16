import { STATUSES, type Status } from "../rules";
import { useOrganizations } from "../organizations/queries";
import { Field, inputClass } from "../ui/Field";
import { SlideOver } from "../ui/SlideOver";
import { checkName, useForm } from "../ui/forms";
import { useSaveContact, type Contact, type ContactInput } from "./queries";

type Props = {
  contact?: Contact;
  defaults?: Partial<ContactInput>;
  onClose: () => void;
  onSaved?: (contact: Contact) => void;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactForm({ contact, defaults, onClose, onSaved }: Props) {
  const form = useForm<ContactInput>({
    name: contact?.name ?? "",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    job_title: contact?.job_title ?? "",
    organization_id: contact?.organization_id ?? null,
    status: contact?.status ?? "Lead",
    ...defaults,
  });
  const organizations = useOrganizations().data ?? [];
  const mutation = useSaveContact();
  const { values, set, errors } = form;

  async function submit() {
    const found: Record<string, string> = {};
    const nameError = checkName(values.name);
    if (nameError) found.name = nameError;
    if (values.email.trim() && !EMAIL.test(values.email.trim())) found.email = "Enter a valid email address.";
    if (!form.check(found)) return;
    const saved = await form.save(() => mutation.mutateAsync({ id: contact?.id, input: values }), "contact");
    if (saved) {
      onSaved?.(saved);
      onClose();
    }
  }

  return (
    <SlideOver
      title={contact ? "Edit contact" : "New contact"}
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
      <Field label="Status" error={errors.status}>
        {(p) => (
          <select
            {...p}
            className={inputClass}
            value={values.status}
            onChange={(e) => set("status", e.target.value as Status)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Organization" optional error={errors.organization_id}>
        {(p) => (
          <select
            {...p}
            className={inputClass}
            value={values.organization_id ?? ""}
            onChange={(e) => set("organization_id", e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">No organization</option>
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
      <Field label="Job title" optional error={errors.job_title}>
        {(p) => (
          <input
            {...p}
            className={inputClass}
            value={values.job_title}
            onChange={(e) => set("job_title", e.target.value)}
          />
        )}
      </Field>
      <Field label="Email" optional error={errors.email}>
        {(p) => (
          <input
            {...p}
            type="email"
            className={inputClass}
            value={values.email}
            onChange={(e) => set("email", e.target.value)}
          />
        )}
      </Field>
      <Field label="Phone" optional error={errors.phone}>
        {(p) => (
          <input
            {...p}
            type="tel"
            className={inputClass}
            value={values.phone}
            onChange={(e) => set("phone", e.target.value)}
          />
        )}
      </Field>
    </SlideOver>
  );
}
