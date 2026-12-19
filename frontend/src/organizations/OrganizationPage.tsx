import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Plus } from "lucide-react";
import { ContactForm } from "../contacts/ContactForm";
import { DealForm } from "../deals/DealForm";
import { CloseDate } from "../deals/DealsPage";
import { formatAmount } from "../format";
import { authorRows } from "../people";
import { StageBadge, StatusBadge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { DetailsPanel, LinkedList, RecordLayout, Stack, linkedRowClass } from "../ui/Details";
import { PageHeader } from "../ui/PageHeader";
import { Panel } from "../ui/Panel";
import { LoadError, Loading, NotFound } from "../ui/States";
import { ApiError } from "../api";
import { DeleteOrganization } from "./DeleteOrganization";
import { OrganizationForm } from "./OrganizationForm";
import { useOrganization } from "./queries";
import styles from "./OrganizationPage.module.css";

export function OrganizationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data: org, isPending, error } = useOrganization(id);
  const [open, setOpen] = useState<"edit" | "delete" | "contact" | "deal" | null>(null);

  if (isPending) return <Loading />;
  if (error) {
    return (
      <>
        <PageHeader title="Organization" />
        {error instanceof ApiError && error.status === 404 ? (
          <NotFound what="organization" />
        ) : (
          <LoadError what="organization" />
        )}
      </>
    );
  }

  const close = () => setOpen(null);
  return (
    <>
      <PageHeader
        title={org.name}
        subtitle={
          <>
            <Link className="link" to="/organizations">
              Organizations
            </Link>
            {org.industry ? ` · ${org.industry}` : null}
          </>
        }
      />
      <RecordLayout>
        <DetailsPanel
          rows={[
            ["Name", org.name],
            [
              "Website",
              org.website ? (
                <a className="link" href={org.website} target="_blank" rel="noreferrer">
                  {org.website.replace(/^https?:\/\//, "")}
                </a>
              ) : null,
            ],
            ["Industry", org.industry],
            ["Notes", org.notes],
            ...authorRows(org),
          ]}
          onEdit={() => setOpen("edit")}
          onDelete={() => setOpen("delete")}
          editLabel="Edit"
          deleteLabel="Delete organization"
        />
        <Stack>
          <Panel
            title="Contacts"
            meta={org.contacts.length}
            actions={
              <Button icon={Plus} onClick={() => setOpen("contact")}>
                Add contact
              </Button>
            }
          >
            <LinkedList empty="No contacts at this organization yet.">
              {org.contacts.map((c) => (
                <li key={c.id}>
                  <Link to={`/contacts/${c.id}`} className={`${linkedRowClass} ${styles.contactRow}`}>
                    <span className="strong-link">{c.name}</span>
                    <span className="muted">{c.job_title}</span>
                    <StatusBadge status={c.status} />
                  </Link>
                </li>
              ))}
            </LinkedList>
          </Panel>
          <Panel
            title="Deals"
            meta={org.deals.length}
            actions={
              <Button icon={Plus} onClick={() => setOpen("deal")}>
                Add deal
              </Button>
            }
          >
            <LinkedList empty="No deals with this organization yet.">
              {org.deals.map((d) => (
                <li key={d.id}>
                  <Link to={`/deals/${d.id}`} className={`${linkedRowClass} ${styles.dealRow}`}>
                    <span className="strong-link">{d.name}</span>
                    <span>
                      <StageBadge stage={d.stage} />
                    </span>
                    <span className="mono">{formatAmount(d.value)}</span>
                    <CloseDate deal={d} />
                  </Link>
                </li>
              ))}
            </LinkedList>
          </Panel>
        </Stack>
      </RecordLayout>
      {open === "edit" ? <OrganizationForm organization={org} onClose={close} /> : null}
      {open === "delete" ? (
        <DeleteOrganization organization={org} onCancel={close} onDeleted={() => navigate("/organizations")} />
      ) : null}
      {open === "contact" ? <ContactForm defaults={{ organization_id: org.id }} onClose={close} /> : null}
      {open === "deal" ? <DealForm defaults={{ organization_id: org.id }} onClose={close} /> : null}
    </>
  );
}
