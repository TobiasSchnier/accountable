import { ConfirmDialog } from "../ui/ConfirmDialog";
import { toast } from "../ui/Toasts";
import { plural } from "../ui/forms";
import { useContactDeletePreview, useDeleteContact } from "./queries";

type Props = { contact: { id: number; name: string }; onCancel: () => void; onDeleted: () => void };

export function DeleteContact({ contact, onCancel, onDeleted }: Props) {
  const preview = useContactDeletePreview(contact.id);
  const mutation = useDeleteContact();

  async function confirm() {
    try {
      await mutation.mutateAsync(contact.id);
      toast("Contact deleted.");
      onDeleted();
    } catch {
      toast.error("Couldn't delete the contact. Try again.");
    }
  }

  const counts = preview.data;
  return (
    <ConfirmDialog
      title={`Delete ${contact.name}?`}
      confirmLabel="Delete contact"
      onConfirm={confirm}
      onCancel={onCancel}
      busy={mutation.isPending || !counts}
    >
      {counts ? (
        <>
          {counts.activities > 0 ? (
            <p>Their {plural(counts.activities, "activity", "activities")} and follow-ups will be deleted.</p>
          ) : null}
          {counts.deals > 0 ? (
            <p>
              {counts.deals === 1 ? "The 1 deal they lead" : `The ${counts.deals} deals they lead`} will be kept without a main
              contact, along with the deals' activities.
            </p>
          ) : null}
          {counts.activities === 0 && counts.deals === 0 ? <p>This can't be undone.</p> : null}
        </>
      ) : preview.isError ? (
        <p role="alert">Couldn't check what's linked, so nothing can be deleted yet. Cancel and try again.</p>
      ) : (
        <p className="muted">Checking what's linked…</p>
      )}
    </ConfirmDialog>
  );
}
