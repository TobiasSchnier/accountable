import { useMemo, useState, type ReactNode } from "react";
import {
  columnFilteringFeature,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Search, Trash2 } from "lucide-react";
import { IconButton } from "./Button";
import styles from "./DataTable.module.css";

type CellValue = string | number | null | undefined;

export type ColumnSpec<T> = {
  id: string;
  header: string;
  /** The value to sort and search by. */
  value: (row: T) => CellValue;
  /** What the cell shows. Defaults to the value. */
  cell?: (row: T) => ReactNode;
  searchable?: boolean;
  align?: "right";
  mono?: boolean;
  width?: string;
};

type Props<T extends RowData> = {
  rows: T[];
  columns: ColumnSpec<T>[];
  /** "organization" and "organizations", for labels and empty states. */
  noun: { one: string; many: string };
  rowLabel: (row: T) => string;
  onOpen?: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  toolbar?: ReactNode;
  /** The add button shown when there are no records at all. */
  emptyAction?: ReactNode;
  /** Replaces "There are no organizations yet." when the rows are empty because of another filter. */
  emptyText?: string;
  initialSort?: SortingState;
};

const compare = (a: CellValue, b: CellValue): number => {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "en", { sensitivity: "base", numeric: true });
};

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    smart: (rowA, rowB, columnId) =>
      compare(rowA.getValue(columnId) as CellValue, rowB.getValue(columnId) as CellValue),
  },
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: {
    contains: (row, columnId, filterValue) => {
      const value = row.getValue(columnId);
      if (value === null || value === undefined) return false;
      return String(value).toLowerCase().includes(String(filterValue).trim().toLowerCase());
    },
  },
});

/** A table with search, sortable headings, row actions and empty states. Every row is shown, with no paging. */
export function DataTable<T extends RowData>({
  rows,
  columns,
  noun,
  rowLabel,
  onOpen,
  onEdit,
  onDelete,
  rowClassName,
  toolbar,
  emptyAction,
  emptyText,
  initialSort = [],
}: Props<T>) {
  const [search, setSearch] = useState("");
  const [sorting, setSorting] = useState<SortingState>(initialSort);

  const searchable = useMemo(() => new Set(columns.filter((c) => c.searchable).map((c) => c.id)), [columns]);
  const defs = useMemo<ColumnDef<typeof features, T>[]>(
    () =>
      columns.map((spec) => ({
        id: spec.id,
        header: spec.header,
        accessorFn: (row: T) => spec.value(row) ?? undefined,
        sortFn: "smart",
        sortUndefined: "last",
        sortDescFirst: false,
      })),
    [columns],
  );

  const table = useTable({
    features,
    columns: defs,
    data: rows,
    state: { sorting, globalFilter: search },
    onSortingChange: setSorting,
    onGlobalFilterChange: setSearch,
    globalFilterFn: "contains",
    getColumnCanGlobalFilter: (column) => searchable.has(column.id),
    enableSortingRemoval: false,
    enableMultiSort: false,
  });

  const specs = new Map(columns.map((c) => [c.id, c]));
  const visible = table.getRowModel().rows;
  const hasActions = !!(onEdit || onDelete);
  const query = search.trim();

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={16} aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${noun.many}`}
            aria-label={`Search ${noun.many}`}
          />
        </label>
        {toolbar}
      </div>
      <div className={styles.panel}>
        <table className={styles.table}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const spec = specs.get(header.column.id)!;
                  const sorted = header.column.getIsSorted();
                  const Arrow = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;
                  return (
                    <th
                      key={header.id}
                      style={spec.width ? { width: spec.width } : undefined}
                      className={spec.align === "right" ? styles.right : undefined}
                      aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                    >
                      <button type="button" className={styles.sort} onClick={header.column.getToggleSortingHandler()}>
                        {spec.header}
                        <Arrow size={13} aria-hidden className={sorted ? styles.arrowOn : styles.arrowOff} />
                      </button>
                    </th>
                  );
                })}
                {hasActions ? (
                  <th className={styles.actionsHead}>
                    <span className="sr-only">Actions</span>
                  </th>
                ) : null}
              </tr>
            ))}
          </thead>
          <tbody>
            {visible.map((row) => {
              const record = row.original;
              return (
                <tr
                  key={row.id}
                  className={`${onOpen ? styles.clickable : ""} ${rowClassName?.(record) ?? ""}`}
                  onClick={(event) => {
                    if (!onOpen || (event.target as HTMLElement).closest("a, button, input")) return;
                    onOpen(record);
                  }}
                >
                  {row.getAllCells().map((cell) => {
                    const spec = specs.get(cell.column.id)!;
                    const shown = spec.cell ? spec.cell(record) : (spec.value(record) ?? "");
                    return (
                      <td
                        key={cell.id}
                        className={`${spec.align === "right" ? styles.right : ""} ${spec.mono ? "mono" : ""}`}
                      >
                        {shown}
                      </td>
                    );
                  })}
                  {hasActions ? (
                    <td className={styles.actions}>
                      {onEdit ? (
                        <IconButton
                          label={`Edit ${noun.one}`}
                          icon={Pencil}
                          onClick={() => onEdit(record)}
                          aria-label={`Edit ${rowLabel(record)}`}
                        />
                      ) : null}
                      {onDelete ? (
                        <IconButton
                          label={`Delete ${noun.one}`}
                          icon={Trash2}
                          tone="danger"
                          tooltip="above-end"
                          onClick={() => onDelete(record)}
                          aria-label={`Delete ${rowLabel(record)}`}
                        />
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
        {visible.length === 0 ? (
          <div className={styles.empty}>
            {rows.length > 0 && query ? (
              <p>
                No {noun.many} match "{query}".
              </p>
            ) : (
              <>
                <p>{emptyText ?? `There are no ${noun.many} yet.`}</p>
                {emptyText ? null : emptyAction}
              </>
            )}
          </div>
        ) : null}
      </div>
      <div className={styles.count} aria-live="polite">
        {query || rows.length !== visible.length
          ? `${visible.length} of ${rows.length} ${noun.many}`
          : `${rows.length} ${rows.length === 1 ? noun.one : noun.many}`}
      </div>
    </div>
  );
}
