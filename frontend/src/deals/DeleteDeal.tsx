import { ConfirmDialog } from "../ui/ConfirmDialog";
import { toast } from "../ui/Toasts";
import { plural } from "../ui/forms";
import { useDealDeletePreview, useDeleteDeal } from "./queries";

type Props = { deal: { id: number; name: string }; onCancel: () => void; onDeleted: () => void };

export function DeleteDeal({ deal, onCancel, onDeleted }: Props) {
  const preview = useDealDeletePreview(deal.id);
  const mutation = useDeleteDeal();

  async function confirm() {
    try {
      await mutation.mutateAsync(deal.id);
      toast("Deal deleted.");
      onDeleted();
    } catch {
      toast.error("Couldn't delete the deal. Try again.");
    }
  }

  const counts = preview.data;
  return (
    <ConfirmDialog
      title={`Delete ${deal.name}?`}
      confirmLabel="Delete deal"
      onConfirm={confirm}
      onCancel={onCancel}
      busy={mutation.isPending || !counts}
    >
      {counts ? (
        counts.activities > 0 ? (
          <p>
            Its {plural(counts.activities, "activity", "activities")}, including follow-ups and stage changes, will be
            deleted.
          </p>
        ) : (
          <p>This can't be undone.</p>
        )
      ) : preview.isError ? (
        <p role="alert">Couldn't check what's linked, so nothing can be deleted yet. Cancel and try again.</p>
      ) : (
        <p className="muted">Checking what's linked…</p>
      )}
    </ConfirmDialog>
  );
}
