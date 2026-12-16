import { Field, inputClass } from "../ui/Field";
import { SlideOver } from "../ui/SlideOver";
import { checkName, useForm } from "../ui/forms";
import { useIndustries, useSaveOrganization, type Organization, type OrganizationInput } from "./queries";

type Props = {
  organization?: Organization;
  onClose: () => void;
  onSaved?: (organization: Organization) => void;
};

export function OrganizationForm({ organization, onClose, onSaved }: Props) {
  const form = useForm<OrganizationInput>({
    name: organization?.name ?? "",
    website: organization?.website ?? "",
    industry: organization?.industry ?? "",
    notes: organization?.notes ?? "",
  });
  const industries = useIndustries().data ?? [];
  const mutation = useSaveOrganization();
  const { values, set, errors } = form;

  async function submit() {
    if (!form.check(checkName(values.name) ? { name: checkName(values.name)! } : {})) return;
    const saved = await form.save(() => mutation.mutateAsync({ id: organization?.id, input: values }), "organization");
    if (saved) {
      onSaved?.(saved);
      onClose();
    }
  }

  return (
    <SlideOver
      title={organization ? "Edit organization" : "New organization"}
      onClose={onClose}
      onSubmit={submit}
      saving={mutation.isPending}
      error={form.formError}
    >
      <Field label="Name" error={errors.name}>
        {(p) => (
          <input
            {...p}
            className={inputClass}
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            maxLength={200}
          />
        )}
      </Field>
      <Field label="Website" optional error={errors.website} hint="https:// is added if you leave it out.">
        {(p) => (
          <input
            {...p}
            className={inputClass}
            value={values.website}
            onChange={(e) => set("website", e.target.value)}
            placeholder="northwind.example"
          />
        )}
      </Field>
      <Field label="Industry" optional error={errors.industry}>
        {(p) => (
          <>
            <input
              {...p}
              className={inputClass}
              value={values.industry}
              onChange={(e) => set("industry", e.target.value)}
              list="industries"
            />
            <datalist id="industries">
              {industries.map((industry) => (
                <option key={industry} value={industry} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field label="Notes" optional error={errors.notes}>
        {(p) => (
          <textarea
            {...p}
            className={inputClass}
            rows={5}
            value={values.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        )}
      </Field>
    </SlideOver>
  );
}
