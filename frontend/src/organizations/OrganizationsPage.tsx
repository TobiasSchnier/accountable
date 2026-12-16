import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Plus } from "lucide-react";
import { formatAmount } from "../format";
import { Button } from "../ui/Button";
import { DataTable, type ColumnSpec } from "../ui/DataTable";
import { PageHeader } from "../ui/PageHeader";
import { LoadError, Loading } from "../ui/States";
import { DeleteOrganization } from "./DeleteOrganization";
import { OrganizationForm } from "./OrganizationForm";
import { useOrganizations, type OrganizationListItem } from "./queries";

const columns: ColumnSpec<OrganizationListItem>[] = [
  {
    id: "name",
    header: "Name",
    value: (o) => o.name,
    cell: (o) => (
      <Link className="strong-link" to={`/organizations/${o.id}`}>
        {o.name}
      </Link>
    ),
    searchable: true,
  },
  { id: "industry", header: "Industry", value: (o) => o.industry, searchable: true },
  {
    id: "website",
    header: "Website",
    value: (o) => o.website?.replace(/^https?:\/\//, ""),
    cell: (o) =>
      o.website ? (
        <a className="link" href={o.website} target="_blank" rel="noreferrer">
          {o.website.replace(/^https?:\/\//, "")}
        </a>
      ) : null,
    searchable: true,
  },
  { id: "contacts", header: "Contacts", value: (o) => o.contact_count, align: "right", mono: true },
  { id: "deals", header: "Open deals", value: (o) => o.open_deal_count, align: "right", mono: true },
  {
    id: "value",
    header: "Open value",
    value: (o) => o.open_value,
    cell: (o) => formatAmount(o.open_value),
    align: "right",
    mono: true,
  },
];

export function OrganizationsPage() {
  const navigate = useNavigate();
  const { data, isPending, isError } = useOrganizations();
  const [editing, setEditing] = useState<OrganizationListItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<OrganizationListItem | null>(null);

  const addButton = (
    <Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>
      New organization
    </Button>
  );

  return (
    <>
      <PageHeader title="Organizations" subtitle="The companies you do business with" actions={addButton} />
      {isPending ? (
        <Loading />
      ) : isError ? (
        <LoadError what="organizations" />
      ) : (
        <DataTable
          rows={data}
          columns={columns}
          noun={{ one: "organization", many: "organizations" }}
          rowLabel={(o) => o.name}
          onOpen={(o) => navigate(`/organizations/${o.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          emptyAction={addButton}
          initialSort={[{ id: "name", desc: false }]}
        />
      )}
      {editing ? (
        <OrganizationForm organization={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      ) : null}
      {deleting ? (
        <DeleteOrganization
          organization={deleting}
          onCancel={() => setDeleting(null)}
          onDeleted={() => setDeleting(null)}
        />
      ) : null}
    </>
  );
}
