import { useState } from "react";
import { Plus } from "lucide-react";
import { DealForm } from "../deals/DealForm";
import { formatDate } from "../format";
import { Button } from "../ui/Button";
import { PageHeader } from "../ui/PageHeader";
import { LoadError, Loading } from "../ui/States";
import { FollowUps } from "./FollowUps";
import { Funnel } from "./Funnel";
import { KpiStrip } from "./KpiStrip";
import { OpenByStage } from "./OpenByStage";
import { RecentActivity } from "./RecentActivity";
import { RevenueChart } from "./RevenueChart";
import { WonLostChart } from "./WonLostChart";
import { useDashboard } from "./queries";
import styles from "./Dashboard.module.css";

export function DashboardPage() {
  const { data, isPending, isError } = useDashboard();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={
          <>
            Sales at a glance, <span className="mono">{formatDate(data?.today)}</span>
          </>
        }
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
            New deal
          </Button>
        }
      />
      {isPending ? (
        <Loading />
      ) : isError ? (
        <LoadError what="dashboard" />
      ) : (
        <div className={styles.dash}>
          <div className={styles.stack}>
            <KpiStrip data={data} />
            <RevenueChart months={data.months} />
            <Funnel funnel={data.funnel} />
            <div className={styles.pair}>
              <WonLostChart months={data.months} />
              <OpenByStage open={data.open} />
            </div>
          </div>
          <div className={styles.stack}>
            <FollowUps followUps={data.follow_ups} />
            <RecentActivity entries={data.recent} />
          </div>
        </div>
      )}
      {adding ? <DealForm onClose={() => setAdding(false)} /> : null}
    </>
  );
}
