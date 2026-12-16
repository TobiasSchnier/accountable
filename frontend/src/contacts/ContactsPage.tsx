import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Plus } from "lucide-react";
import { STATUSES, type Status } from "../rules";
import { StatusBadge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { DataTable, type ColumnSpec } from "../ui/DataTable";
import { PageHeader } from "../ui/PageHeader";
import { LoadError, Loading } from "../ui/States";
import { ContactForm } from "./ContactForm";
import { DeleteContact } from "./DeleteContact";
import { useContacts, type Contact } from "./queries";
import styles from "./ContactsPage.module.css";

const STATUS_ORDER: Record<Status, number> = { Lead: 0, Qualified: 1, Customer: 2 };

const columns: ColumnSpec<Contact>[] = [
  {
    id: "name",
    header: "Name",
    value: (c) => c.name,
    cell: (c) => (
      <Link className="strong-link" to={`/contacts/${c.id}`}>
        {c.name}
      </Link>
    ),
    searchable: true,
  },
  {
    id: "organization",
    header: "Organization",
    value: (c) => c.organization_name,
    cell: (c) =>
      c.organization_id ? (
        <Link className="link" to={`/organizations/${c.organization_id}`}>
          {c.organization_name}
        </Link>
      ) : (
        <span className="muted">No organization</span>
      ),
    searchable: true,
  },
  { id: "job_title", header: "Job title", value: (c) => c.job_title, searchable: true },
  { id: "email", header: "Email", value: (c) => c.email, searchable: true },
  { id: "phone", header: "Phone", value: (c) => c.phone, searchable: true, mono: true },
  {
    id: "status",
    header: "Status",
    value: (c) => STATUS_ORDER[c.status],
    cell: (c) => <StatusBadge status={c.status} />,
  },
];

export function ContactsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = STATUSES.find((s) => s === params.get("status")) ?? null;
  const { data, isPending, isError } = useContacts();
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const counts = useMemo(() => {
    const all = data ?? [];
    return Object.fromEntries([
      ["All", all.length],
      ...STATUSES.map((s) => [s, all.filter((c) => c.status === s).length]),
    ]);
  }, [data]);
  const rows = useMemo(() => (data ?? []).filter((c) => !status || c.status === status), [data, status]);

  const addButton = (
    <Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>
      New contact
    </Button>
  );

  const filter = (
    <div className={styles.filter} role="group" aria-label="Filter by status">
      {(["All", ...STATUSES] as const).map((option) => {
        const active = option === "All" ? status === null : status === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            className={active ? styles.active : undefined}
            onClick={() => setParams(option === "All" ? {} : { status: option }, { replace: true })}
          >
            {option}
            <span className={styles.count}>{counts[option] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Contacts"
        subtitle="The people you deal with: leads, qualified contacts and customers"
        actions={addButton}
      />
      {isPending ? (
        <Loading />
      ) : isError ? (
        <LoadError what="contacts" />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          noun={{ one: "contact", many: "contacts" }}
          rowLabel={(c) => c.name}
          onOpen={(c) => navigate(`/contacts/${c.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          toolbar={filter}
          emptyAction={addButton}
          emptyText={status && data.length > 0 ? `There are no contacts with the ${status} status.` : undefined}
          initialSort={[{ id: "name", desc: false }]}
        />
      )}
      {editing ? (
        <ContactForm
          contact={editing === "new" ? undefined : editing}
          defaults={editing === "new" && status ? { status } : undefined}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {deleting ? (
        <DeleteContact contact={deleting} onCancel={() => setDeleting(null)} onDeleted={() => setDeleting(null)} />
      ) : null}
    </>
  );
}
