import { ConfirmDialog } from "../ui/ConfirmDialog";
import { toast } from "../ui/Toasts";
import { plural } from "../ui/forms";
import { useDeleteOrganization, useOrganizationDeletePreview } from "./queries";

type Props = { organization: { id: number; name: string }; onCancel: () => void; onDeleted: () => void };

/** Asks before deleting, and says what happens to the contacts, deals and activities. */
export function DeleteOrganization({ organization, onCancel, onDeleted }: Props) {
  const preview = useOrganizationDeletePreview(organization.id);
  const mutation = useDeleteOrganization();

  async function confirm() {
    try {
      await mutation.mutateAsync(organization.id);
      toast("Organization deleted.");
      onDeleted();
    } catch {
      toast.error("Couldn't delete the organization. Try again.");
    }
  }

  const counts = preview.data;
  return (
    <ConfirmDialog
      title={`Delete ${organization.name}?`}
      confirmLabel="Delete organization"
      onConfirm={confirm}
      onCancel={onCancel}
      busy={mutation.isPending || !counts}
    >
      {counts ? (
        <>
          {counts.contacts > 0 ? (
            <p>
              {counts.contacts === 1 ? "Its 1 contact" : `Its ${counts.contacts} contacts`} will be kept without an
              organization.
            </p>
          ) : null}
          {counts.deals > 0 ? (
            <p>
              Its {plural(counts.deals, "deal")}
              {counts.activities > 0 ? ` and their ${plural(counts.activities, "activity", "activities")}` : ""} will be
              deleted.
            </p>
          ) : null}
          {counts.contacts === 0 && counts.deals === 0 ? <p>This can't be undone.</p> : null}
        </>
      ) : preview.isError ? (
        <p role="alert">Couldn't check what's linked, so nothing can be deleted yet. Cancel and try again.</p>
      ) : (
        <p className="muted">Checking what's linked…</p>
      )}
    </ConfirmDialog>
  );
}
