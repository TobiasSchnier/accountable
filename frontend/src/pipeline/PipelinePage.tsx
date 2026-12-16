import { useCallback, useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  closestCorners,
  getFirstCollision,
  pointerWithin,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { refreshAll } from "../api";
import { DealForm } from "../deals/DealForm";
import { moveDeal, useDeals, type Deal } from "../deals/queries";
import { formatAmount, formatDate, todayISO } from "../format";
import { STAGES, isOpen, type Stage } from "../rules";
import { Button } from "../ui/Button";
import { PageHeader } from "../ui/PageHeader";
import { LoadError, Loading } from "../ui/States";
import { toast } from "../ui/Toasts";
import { Column } from "./Column";
import { CardFace } from "./DealCard";
import { boardTotals, findStage, moveCard, toColumns, type Columns } from "./moveCard";
import styles from "./Pipeline.module.css";

type Drag = { id: number; snapshot: Columns<Deal> };

function columnOf(id: UniqueIdentifier, columns: Columns<Deal>): Stage | undefined {
  const key = String(id);
  if (key.startsWith("column:")) return key.slice("column:".length) as Stage;
  return findStage(columns, Number(id));
}

export function PipelinePage() {
  const { data, isPending, isError } = useDeals();
  const [columns, setColumns] = useState<Columns<Deal> | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [adding, setAdding] = useState<Stage | "new" | null>(null);
  const saving = useRef(0);
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const justCrossed = useRef(false);

  // Take the server's order, except while a card is in the air or a move is being saved.
  useEffect(() => {
    if (data && !drag && saving.current === 0) setColumns(toColumns(data));
  }, [data, drag]);

  // After a card crosses into another column, let the layout settle before it can cross again.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      justCrossed.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [columns]);

  /**
   * dnd-kit's approach for several sortable lists: find the column under the pointer, then the
   * closest card in it. A card changes column only when the pointer is inside that column, and
   * not again until the layout has settled. Guessing from overlap in the gap between two columns
   * made the card flip between them on every render until React gave up.
   * dnd-kit runs it while rendering, so it takes the columns of that same render.
   */
  const collisionDetection: CollisionDetection = useCallback(
    (args) => {
      if (args.pointerCoordinates === null) return closestCorners(args); // Keyboard moves
      let overId = getFirstCollision(pointerWithin(args), "id");
      if (overId == null || !columns) {
        // Between columns or off the board: the card stays where it last was.
        return lastOverId.current != null ? [{ id: lastOverId.current }] : [];
      }
      const key = String(overId);
      const target = key.startsWith("column:")
        ? (key.slice("column:".length) as Stage)
        : findStage(columns, Number(overId));
      if (justCrossed.current && target !== findStage(columns, Number(args.active.id))) {
        lastOverId.current = args.active.id;
        return [{ id: args.active.id }];
      }
      if (key.startsWith("column:") && target) {
        const ids = new Set(columns[target].map((d) => d.id));
        if (ids.size > 0) {
          const closest = closestCenter({
            ...args,
            droppableContainers: args.droppableContainers.filter((c) => ids.has(Number(c.id))),
          });
          overId = closest[0]?.id ?? overId;
        }
      }
      lastOverId.current = overId;
      return [{ id: overId }];
    },
    [columns],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );

  if (isPending || (!columns && !isError)) return <Loading />;
  if (isError || !columns) return <LoadError what="pipeline" />;

  const board = columns;
  const totals = boardTotals(board);
  const dealById = (id: UniqueIdentifier) => STAGES.flatMap((s) => board[s]).find((d) => d.id === Number(id));
  const active = drag ? dealById(drag.id) : undefined;

  function onDragStart({ active }: DragStartEvent) {
    setDrag({ id: Number(active.id), snapshot: board });
  }

  // Crossing into another column: show the card there at once, with the stage rules applied.
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || !drag) return;
    const from = columnOf(active.id, board);
    const to = columnOf(over.id, board);
    if (!from || !to || from === to) return;
    const ids = board[to].map((d) => d.id);
    let index = ids.length;
    if (!String(over.id).startsWith("column:")) {
      const translated = active.rect.current.translated;
      const below = translated ? translated.top > over.rect.top + over.rect.height / 2 : false;
      index = ids.indexOf(Number(over.id)) + (below ? 1 : 0);
    }
    justCrossed.current = true;
    setColumns(moveCard(drag.snapshot, drag.id, to, index, todayISO()));
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!drag) return;
    const { id, snapshot } = drag;
    setDrag(null);
    const stage = columnOf(active.id, board);
    if (!over || !stage) {
      setColumns(snapshot);
      return;
    }
    const ids = board[stage].map((d) => d.id);
    let index = ids.indexOf(id);
    if (!String(over.id).startsWith("column:")) {
      const overIndex = ids.indexOf(Number(over.id));
      if (overIndex >= 0) index = overIndex;
    }
    void commit(snapshot, id, stage, index);
  }

  function onDragCancel() {
    if (drag) setColumns(drag.snapshot);
    setDrag(null);
  }

  /** Shows the drop at once, saves it in the background, and puts the card back if saving fails. */
  async function commit(snapshot: Columns<Deal>, id: number, stage: Stage, index: number) {
    const fromStage = findStage(snapshot, id)!;
    const deal = snapshot[fromStage].find((d) => d.id === id)!;
    const fromIndex = snapshot[fromStage].indexOf(deal);
    setColumns(moveCard(snapshot, id, stage, index, todayISO()));
    if (fromStage === stage && fromIndex === index) return;

    saving.current += 1;
    try {
      await moveDeal(id, stage, index);
      if (fromStage !== stage) toast(stageMessage(deal, fromStage, stage));
    } catch {
      setColumns(snapshot);
      toast.error(`Couldn't move ${deal.name}. It's back where it was.`);
    } finally {
      saving.current -= 1;
      void refreshAll();
    }
  }

  const name = (id: UniqueIdentifier) => dealById(id)?.name ?? "The deal";
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${name(active.id)} is in ${columnOf(over.id, board)}.` : `${name(active.id)} is outside the board.`,
    onDragEnd: ({ active, over }) =>
      over ? `${name(active.id)} dropped in ${columnOf(over.id, board)}.` : `${name(active.id)} put back.`,
    onDragCancel: ({ active }) => `Moving ${name(active.id)} was cancelled. It's back where it was.`,
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Pipeline"
        subtitle="Drag a card to change its stage or its place"
        actions={
          <div className={styles.totals}>
            <div>
              <div className={styles.totalLabel}>Open value</div>
              <div className={styles.totalValue} data-testid="board-value">
                {formatAmount(totals.value)}
              </div>
            </div>
            <div>
              <div className={styles.totalLabel}>Expected revenue</div>
              <div className={styles.totalValue} data-testid="board-expected">
                {formatAmount(totals.expected)}
              </div>
            </div>
            <div>
              <div className={styles.totalLabel}>Open deals</div>
              <div className={styles.totalValue} data-testid="board-count">
                {totals.count}
              </div>
            </div>
            <Button variant="primary" icon={Plus} onClick={() => setAdding("new")}>
              New deal
            </Button>
          </div>
        }
      />
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        // Scroll the board sideways only near its edge. dnd-kit's default zone (a fifth of the width)
        // covered the whole Won column, so aiming at Won scrolled Lost under the pointer.
        autoScroll={{ threshold: { x: 0.05, y: 0.2 } }}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              "Press Space to pick up the deal, the arrow keys to move it, Space to drop it and Escape to cancel. Press Enter to open the deal.",
          },
        }}
      >
        <div className={styles.boardScroll}>
          <div className={styles.board}>
            {STAGES.map((stage) => (
              <Column key={stage} stage={stage} deals={board[stage]} onAdd={setAdding} />
            ))}
          </div>
        </div>
        <DragOverlay>{active ? <CardFace deal={active} overlay /> : null}</DragOverlay>
      </DndContext>
      {adding ? (
        <DealForm defaults={adding === "new" ? undefined : { stage: adding }} onClose={() => setAdding(null)} />
      ) : null}
    </div>
  );
}

function stageMessage(deal: Deal, from: Stage, to: Stage): string {
  let message = `${deal.name} moved from ${from} to ${to}.`;
  if (!isOpen(to)) message += ` Close date set to ${formatDate(todayISO())}.`;
  if (to === "Won" && deal.contact_name) message += ` ${deal.contact_name} is now a customer.`;
  if (isOpen(to) && !isOpen(from)) message += " Close date cleared.";
  return message;
}
