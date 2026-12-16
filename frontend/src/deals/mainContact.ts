import { useState } from "react";
import { useContacts, type Contact } from "../contacts/queries";
import type { useForm } from "../ui/forms";
import type { Deal, DealInput } from "./queries";

type DealFormState = ReturnType<typeof useForm<DealInput>>;

/**
 * The deal's main contact, who works at the deal's organization (concern 6). A change of
 * organization clears a contact who isn't there, and brings them back when the organization fits
 * them again.
 */
export function useMainContact(form: DealFormState, deal: Deal | undefined) {
  const contacts = useContacts().data ?? [];
  const [setAside, setSetAside] = useState<number | null>(null);
  const { values } = form;

  function changeOrganization(id: number | null) {
    const candidate = values.contact_id ?? setAside;
    const contact = contacts.find((c) => c.id === candidate);
    const fits = !!contact && worksFor(contact, id, deal);
    form.setValues((v) => ({ ...v, organization_id: id, contact_id: fits ? candidate : null }));
    setSetAside(fits ? null : candidate);
    form.clearErrors("organization_id", "contact_id");
  }

  function changeContact(id: number | null) {
    setSetAside(null);
    form.set("contact_id", id);
  }

  return {
    choices: contactChoices(contacts, values),
    cleared: clearedContact(contacts, values, deal, setAside),
    changeOrganization,
    changeContact,
  };
}

/** The contacts at the deal's organization by name, and the chosen one even when they're elsewhere. */
function contactChoices(contacts: Contact[], values: DealInput): Contact[] {
  const choices = contacts
    .filter((c) => c.organization_id !== null && c.organization_id === values.organization_id)
    .sort((a, b) => a.name.localeCompare(b.name));
  const chosen = contacts.find((c) => c.id === values.contact_id);
  if (chosen && !choices.includes(chosen)) choices.unshift(chosen);
  return choices;
}

/** The deal keeps a main contact who moved organization later, as long as the deal's organization doesn't change. */
function worksFor(contact: Contact, organizationId: number | null, deal: Deal | undefined): boolean {
  if (contact.organization_id === organizationId) return true;
  return !!deal && contact.id === deal.contact_id && organizationId === deal.organization_id;
}

/**
 * The contact that saving will clear, so the form can say so: one picked in this form before a
 * change of organization, or the stored contact when the deal moves to an organization they aren't at.
 */
function clearedContact(
  contacts: Contact[],
  values: DealInput,
  deal: Deal | undefined,
  setAside: number | null,
): Contact | undefined {
  if (values.contact_id !== null) return undefined;
  const picked = values.organization_id !== null ? contacts.find((c) => c.id === setAside) : undefined;
  return picked ?? clearedStoredContact(contacts, values, deal);
}

function clearedStoredContact(contacts: Contact[], values: DealInput, deal: Deal | undefined): Contact | undefined {
  if (!deal || values.organization_id === deal.organization_id) return undefined;
  const stored = contacts.find((c) => c.id === deal.contact_id);
  return stored && stored.organization_id !== values.organization_id ? stored : undefined;
}
