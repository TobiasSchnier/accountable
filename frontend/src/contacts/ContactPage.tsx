import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError } from "../api";
import { Timeline } from "../activities/Timeline";
import { CloseDate } from "../deals/DealsPage";
import { formatAmount } from "../format";
import { authorRows } from "../people";
import { StageBadge, StatusBadge } from "../ui/Badge";
import { DetailsPanel, LinkedList, RecordLayout, Stack, linkedRowClass } from "../ui/Details";
import { PageHeader } from "../ui/PageHeader";
import { Panel } from "../ui/Panel";
import { LoadError, Loading, NotFound } from "../ui/States";
import { ContactForm } from "./ContactForm";
import { DeleteContact } from "./DeleteContact";
import { useContact } from "./queries";
import styles from "./ContactPage.module.css";

export function ContactPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data: contact, isPending, error } = useContact(id);
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);

  if (isPending) return <Loading />;
  if (error) {
    return (
      <>
        <PageHeader title="Contact" />
        {error instanceof ApiError && error.status === 404 ? <NotFound what="contact" /> : <LoadError what="contact" />}
      </>
    );
  }

  const close = () => setOpen(null);
  return (
    <>
      <PageHeader
        title={
          <span className={styles.title}>
            {contact.name} <StatusBadge status={contact.status} />
          </span>
        }
        subtitle={
          <>
            {[contact.job_title, contact.organization_name].filter(Boolean).join(" at ") || (
              <Link className="link" to="/contacts">
                Contacts
              </Link>
            )}
          </>
        }
      />
      <RecordLayout>
        <Stack>
          <DetailsPanel
            rows={[
              ["Name", contact.name],
              ["Status", <StatusBadge status={contact.status} />],
              [
                "Organization",
                contact.organization_id ? (
                  <Link className="link" to={`/organizations/${contact.organization_id}`}>
                    {contact.organization_name}
                  </Link>
                ) : (
                  <span className="muted">No organization</span>
                ),
              ],
              ["Job title", contact.job_title],
              [
                "Email",
                contact.email ? (
                  <a className="link" href={`mailto:${contact.email}`}>
                    {contact.email}
                  </a>
                ) : null,
              ],
              ["Phone", contact.phone ? <span className="mono">{contact.phone}</span> : null],
              ...authorRows(contact),
            ]}
            onEdit={() => setOpen("edit")}
            onDelete={() => setOpen("delete")}
            editLabel="Edit"
            deleteLabel="Delete contact"
          />
          <Panel title="Deals they lead" meta={contact.deals.length}>
            <LinkedList empty="Not the main contact on any deal.">
              {contact.deals.map((d) => (
                <li key={d.id}>
                  <Link to={`/deals/${d.id}`} className={`${linkedRowClass} ${styles.dealRow}`}>
                    <span className={styles.dealName}>
                      <span className="strong-link">{d.name}</span>
                      <span className={styles.dealMeta}>
                        <span className="mono">{formatAmount(d.value)}</span> · <CloseDate deal={d} />
                      </span>
                    </span>
                    <StageBadge stage={d.stage} />
                  </Link>
                </li>
              ))}
            </LinkedList>
          </Panel>
        </Stack>
        <Timeline contactId={contact.id} />
      </RecordLayout>
      {open === "edit" ? <ContactForm contact={contact} onClose={close} /> : null}
      {open === "delete" ? (
        <DeleteContact contact={contact} onCancel={close} onDeleted={() => navigate("/contacts")} />
      ) : null}
    </>
  );
}
