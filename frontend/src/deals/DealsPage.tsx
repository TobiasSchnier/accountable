import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Plus } from "lucide-react";
import { formatAmount, formatDate, formatPercent } from "../format";
import { STAGES } from "../rules";
import { LateBadge, StageBadge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { DataTable, type ColumnSpec } from "../ui/DataTable";
import { PageHeader } from "../ui/PageHeader";
import { LoadError, Loading } from "../ui/States";
import { DealForm } from "./DealForm";
import { DeleteDeal } from "./DeleteDeal";
import { useDeals, type Deal } from "./queries";
import styles from "./DealsPage.module.css";

export function CloseDate({ deal }: { deal: Pick<Deal, "close_date" | "is_late"> }) {
  if (!deal.close_date) return <span className="muted">No close date</span>;
  return (
    <span className={deal.is_late ? styles.late : undefined}>
      <span className="mono">{formatDate(deal.close_date)}</span>
      {deal.is_late ? <LateBadge /> : null}
    </span>
  );
}

const columns: ColumnSpec<Deal>[] = [
  {
    id: "name",
    header: "Name",
    value: (d) => d.name,
    cell: (d) => (
      <Link className="strong-link" to={`/deals/${d.id}`}>
        {d.name}
      </Link>
    ),
    searchable: true,
  },
  {
    id: "organization",
    header: "Organization",
    value: (d) => d.organization_name,
    cell: (d) => (
      <Link className="link" to={`/organizations/${d.organization_id}`}>
        {d.organization_name}
      </Link>
    ),
    searchable: true,
  },
  {
    id: "contact",
    header: "Main contact",
    value: (d) => d.contact_name,
    cell: (d) =>
      d.contact_id ? (
        <Link className="link" to={`/contacts/${d.contact_id}`}>
          {d.contact_name}
        </Link>
      ) : (
        <span className="muted">None</span>
      ),
    searchable: true,
  },
  { id: "stage", header: "Stage", value: (d) => STAGES.indexOf(d.stage), cell: (d) => <StageBadge stage={d.stage} /> },
  {
    id: "value",
    header: "Value",
    value: (d) => d.value,
    cell: (d) => formatAmount(d.value),
    align: "right",
    mono: true,
  },
  {
    id: "probability",
    header: "Probability",
    value: (d) => d.probability,
    cell: (d) => formatPercent(d.probability),
    align: "right",
    mono: true,
  },
  { id: "close_date", header: "Close date", value: (d) => d.close_date, cell: (d) => <CloseDate deal={d} /> },
];

export function DealsPage() {
  const navigate = useNavigate();
  const { data, isPending, isError } = useDeals();
  const [editing, setEditing] = useState<Deal | "new" | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);

  const addButton = (
    <Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>
      New deal
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Deals"
        subtitle="Potential sales, with their stage, value and close date"
        actions={addButton}
      />
      {isPending ? (
        <Loading />
      ) : isError ? (
        <LoadError what="deals" />
      ) : (
        <DataTable
          rows={data}
          columns={columns}
          noun={{ one: "deal", many: "deals" }}
          rowLabel={(d) => d.name}
          onOpen={(d) => navigate(`/deals/${d.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          emptyAction={addButton}
          initialSort={[{ id: "name", desc: false }]}
        />
      )}
      {editing ? <DealForm deal={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} /> : null}
      {deleting ? (
        <DeleteDeal deal={deleting} onCancel={() => setDeleting(null)} onDeleted={() => setDeleting(null)} />
      ) : null}
    </>
  );
}
