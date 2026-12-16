import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import type { Deal } from "../deals/queries";
import { formatAmount } from "../format";
import type { Stage } from "../rules";
import { columnTotals } from "./moveCard";
import { DealCard } from "./DealCard";
import styles from "./Pipeline.module.css";

type Props = { stage: Stage; deals: Deal[]; onAdd: (stage: Stage) => void };

export function Column({ stage, deals, onAdd }: Props) {
  // The whole column is the drop target, header included, so the pointer anywhere in it counts.
  const { setNodeRef, isOver } = useDroppable({ id: `column:${stage}`, data: { stage } });
  const sums = columnTotals(deals);
  const headingId = `column-${stage}`;

  return (
    <section
      ref={setNodeRef}
      className={`${styles.column} ${styles[`col${stage}`]} ${isOver ? styles.over : ""}`}
      aria-labelledby={headingId}
      data-stage={stage}
    >
      <header className={styles.columnHead}>
        <div className={styles.columnRow}>
          <h2 id={headingId} className={styles.columnName}>
            {stage}
          </h2>
          <span className={styles.columnCount} aria-label={`${sums.count} deals`} data-testid="column-count">
            {sums.count}
          </span>
        </div>
        <div className={styles.columnValue} data-testid="column-value">
          {formatAmount(sums.value)}
        </div>
        <div className={styles.columnExpected} data-testid="column-expected">
          {formatAmount(sums.expected)} expected
        </div>
      </header>
      <SortableContext id={stage} items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div className={styles.cards} data-testid="column-cards">
          {deals.map((deal) => (
            <DealCard key={deal.id} deal={deal} />
          ))}
        </div>
      </SortableContext>
      <button type="button" className={styles.add} onClick={() => onAdd(stage)} aria-label={`Add deal in ${stage}`}>
        <Plus size={14} aria-hidden />
        Add deal
      </button>
    </section>
  );
}
