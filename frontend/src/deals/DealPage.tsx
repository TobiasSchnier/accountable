import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError } from "../api";
import { Timeline } from "../activities/Timeline";
import { formatAmount, formatDate, formatPercent } from "../format";
import { authorRows } from "../people";
import { isOpen } from "../rules";
import { LateBadge, StageBadge } from "../ui/Badge";
import { DetailsPanel, RecordLayout } from "../ui/Details";
import { PageHeader } from "../ui/PageHeader";
import { LoadError, Loading, NotFound } from "../ui/States";
import { DealForm } from "./DealForm";
import { DeleteDeal } from "./DeleteDeal";
import { useDeal } from "./queries";
import styles from "./DealPage.module.css";

export function DealPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data: deal, isPending, error } = useDeal(id);
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);

  if (isPending) return <Loading />;
  if (error) {
    return (
      <>
        <PageHeader title="Deal" />
        {error instanceof ApiError && error.status === 404 ? <NotFound what="deal" /> : <LoadError what="deal" />}
      </>
    );
  }

  const close = () => setOpen(null);
  return (
    <>
      <PageHeader
        title={
          <span className={styles.title}>
            {deal.name} <StageBadge stage={deal.stage} />
            {deal.is_late ? <LateBadge /> : null}
          </span>
        }
        subtitle={
          <>
            <Link className="link" to={`/organizations/${deal.organization_id}`}>
              {deal.organization_name}
            </Link>
            {" · "}
            <span className="mono">{formatAmount(deal.value)}</span>
          </>
        }
      />
      <RecordLayout>
        <DetailsPanel
          rows={[
            ["Name", deal.name],
            [
              "Organization",
              <Link className="link" to={`/organizations/${deal.organization_id}`}>
                {deal.organization_name}
              </Link>,
            ],
            [
              "Main contact",
              deal.contact_id ? (
                <Link className="link" to={`/contacts/${deal.contact_id}`}>
                  {deal.contact_name}
                </Link>
              ) : (
                <span className="muted">No main contact</span>
              ),
            ],
            ["Stage", <StageBadge stage={deal.stage} />],
            ["Value", <span className="mono">{formatAmount(deal.value)}</span>],
            ["Probability", <span className="mono">{formatPercent(deal.probability)}</span>],
            ["Expected revenue", <span className="mono">{formatAmount(deal.expected_revenue)}</span>],
            [
              isOpen(deal.stage) ? "Expected close date" : "Close date",
              deal.close_date ? (
                <span className={deal.is_late ? styles.late : undefined}>
                  <span className="mono">{formatDate(deal.close_date)}</span>
                  {deal.is_late ? <LateBadge /> : null}
                </span>
              ) : (
                <span className="muted">No close date</span>
              ),
            ],
            ...authorRows(deal),
          ]}
          onEdit={() => setOpen("edit")}
          onDelete={() => setOpen("delete")}
          editLabel="Edit"
          deleteLabel="Delete deal"
        />
        <Timeline dealId={deal.id} />
      </RecordLayout>
      {open === "edit" ? <DealForm deal={deal} onClose={close} /> : null}
      {open === "delete" ? <DeleteDeal deal={deal} onCancel={close} onDeleted={() => navigate("/deals")} /> : null}
    </>
  );
}
