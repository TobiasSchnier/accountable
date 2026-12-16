import { forwardRef, type HTMLAttributes } from "react";
import { useNavigate } from "react-router";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { User } from "lucide-react";
import type { Deal } from "../deals/queries";
import { formatAmount, formatDate, formatPercent } from "../format";
import styles from "./Pipeline.module.css";

const METER: Record<Deal["stage"], string> = {
  New: "var(--stage-qualified)",
  Qualified: "var(--stage-qualified)",
  Proposal: "var(--stage-proposal)",
  Negotiation: "var(--stage-negotiation)",
  // Sea Green in both modes: the dark Won fill is too deep to read as a thin bar on a black card.
  Won: "var(--green)",
  Lost: "var(--stage-lost)",
};

type CardProps = HTMLAttributes<HTMLDivElement> & { deal: Deal; overlay?: boolean };

/** How a deal looks on the board. */
export const CardFace = forwardRef<HTMLDivElement, CardProps>(function CardFace(
  { deal, overlay, className, ...rest },
  ref,
) {
  return (
    <div
      ref={ref}
      className={`${styles.card} ${deal.is_late ? styles.lateCard : ""} ${overlay ? styles.overlay : ""} ${className ?? ""}`}
      data-deal-id={overlay ? undefined : deal.id}
      {...rest}
    >
      <div className={styles.org}>{deal.organization_name}</div>
      <div className={styles.cardName}>{deal.name}</div>
      {deal.contact_name ? (
        <div className={styles.contact}>
          <User size={11} aria-hidden />
          {deal.contact_name}
        </div>
      ) : null}
      <div className={styles.value}>{formatAmount(deal.value)}</div>
      <div className={styles.meter} aria-hidden>
        <i style={{ width: `${deal.probability}%`, background: METER[deal.stage] }} />
      </div>
      <div className={styles.foot}>
        <span className={styles.date}>
          {deal.close_date ? formatDate(deal.close_date) : <span className={styles.noDate}>No close date</span>}
        </span>
        {deal.is_late ? <span className={styles.lateFlag}>Late</span> : <span>{formatPercent(deal.probability)}</span>}
      </div>
    </div>
  );
});

/** A card that can be dragged, clicked to open, or picked up with Space and opened with Enter. */
export function DealCard({ deal }: { deal: Deal }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, active } = useSortable({
    id: deal.id,
    data: { stage: deal.stage },
  });
  const label = `${deal.name}, ${deal.organization_name}, ${formatAmount(deal.value)}, ${deal.stage}${deal.is_late ? ", late" : ""}`;

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        className={styles.slot}
        style={{
          transform: CSS.Translate.toString(transform),
          transition,
          height: active?.rect.current.initial?.height,
        }}
        data-testid="drop-slot"
        aria-hidden
      />
    );
  }

  return (
    <CardFace
      ref={setNodeRef}
      deal={deal}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-label={label}
      aria-roledescription="deal card"
      onClick={() => navigate(`/deals/${deal.id}`)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          navigate(`/deals/${deal.id}`);
          return;
        }
        listeners?.onKeyDown?.(event);
      }}
    />
  );
}
