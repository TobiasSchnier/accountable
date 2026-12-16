import { Line, LineChart, YAxis } from "recharts";
import { formatAmount, formatAmountShort, formatPercent } from "../format";
import type { Dashboard } from "./queries";
import styles from "./Dashboard.module.css";

const STAGE_FILL = {
  New: "var(--stage-new)",
  Qualified: "var(--stage-qualified)",
  Proposal: "var(--stage-proposal)",
  Negotiation: "var(--stage-negotiation)",
} as const;

/** The four headline figures, each with a small visual under it. */
export function KpiStrip({ data }: { data: Dashboard }) {
  const { open, won, months } = data;
  const share = open.value ? Math.round((open.expected / open.value) * 100) : 0;
  return (
    <section className={styles.strip} aria-label="Headline figures">
      <div className={styles.seg}>
        <div className={styles.segLabel}>Open pipeline</div>
        <div className={styles.segValue} title={formatAmount(open.value)} data-testid="kpi-open-value">
          {formatAmountShort(open.value)}
        </div>
        <div className={styles.minibar} aria-hidden>
          {open.by_stage
            .filter((s) => s.value > 0)
            .map((s) => (
              <i
                key={s.stage}
                style={{ flex: s.value, background: STAGE_FILL[s.stage as keyof typeof STAGE_FILL] }}
                title={`${s.stage}: ${formatAmount(s.value)}`}
              />
            ))}
        </div>
        <div className={styles.segSub}>
          <b data-testid="kpi-open-count">{open.count}</b> open deals,{" "}
          <b className={styles.alert} data-testid="kpi-late-count">
            {open.late_count}
          </b>{" "}
          late
        </div>
      </div>
      <div className={styles.seg}>
        <div className={styles.segLabel}>Expected revenue</div>
        <div className={styles.segValue} title={formatAmount(open.expected)} data-testid="kpi-expected">
          {formatAmountShort(open.expected)}
        </div>
        <div className={styles.minibar} aria-hidden>
          <i style={{ flex: open.expected, background: "var(--marigold)" }} />
          <i style={{ flex: Math.max(open.value - open.expected, 0), background: "transparent" }} />
        </div>
        <div className={styles.segSub}>
          <b>{formatPercent(share)}</b> of the open pipeline
        </div>
      </div>
      <div className={styles.seg}>
        <div className={styles.segLabel}>Won, last 12 months</div>
        <div className={styles.segValue} title={formatAmount(won.revenue)} data-testid="kpi-won-revenue">
          {formatAmountShort(won.revenue)}
        </div>
        <div className={styles.spark} aria-hidden>
          <LineChart
            accessibilityLayer={false}
            tabIndex={-1}
            width={150}
            height={26}
            data={months}
            margin={{ top: 3, right: 2, bottom: 3, left: 2 }}
          >
            <YAxis hide domain={["dataMin", "dataMax"]} />
            <Line dataKey="revenue" stroke="var(--green)" strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </div>
        <div className={styles.segSub}>
          <b data-testid="kpi-won-count">{won.count}</b> deals won
        </div>
      </div>
      <div className={styles.seg}>
        <div className={styles.segLabel}>Win rate, last 12 months</div>
        <div className={styles.segValue} data-testid="kpi-win-rate">
          {won.win_rate === null ? "–" : formatPercent(won.win_rate)}
        </div>
        <div className={styles.minibar} aria-hidden>
          <i style={{ flex: won.count, background: "var(--green)" }} />
          <i style={{ flex: won.lost_count, background: "var(--stage-lost)" }} />
        </div>
        <div className={styles.segSub}>
          <b>{won.count}</b> won, <b>{won.lost_count}</b> lost
        </div>
      </div>
    </section>
  );
}
