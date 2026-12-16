import { formatAmount } from "../format";
import { Panel } from "../ui/Panel";
import type { Dashboard } from "./queries";
import styles from "./Dashboard.module.css";

const FILL = {
  New: "var(--stage-new)",
  Qualified: "var(--stage-qualified)",
  Proposal: "var(--stage-proposal)",
  Negotiation: "var(--stage-negotiation)",
} as Record<string, string>;

/** Each open stage with its number of deals, a bar for its value, its value and expected revenue. */
export function OpenByStage({ open }: { open: Dashboard["open"] }) {
  const max = Math.max(...open.by_stage.map((s) => s.value), 1);
  return (
    <Panel title="Open pipeline by stage">
      <div className={styles.osl} data-testid="open-by-stage">
        {open.by_stage.map((s) => (
          <div key={s.stage} className={styles.osr}>
            <div className={styles.osn}>
              {s.stage}
              <small>
                {s.count} {s.count === 1 ? "deal" : "deals"}
              </small>
            </div>
            <div className={styles.ost} role="img" aria-label={`${s.stage}: ${formatAmount(s.value)}`}>
              <i style={{ width: `${(s.value / max) * 100}%`, background: FILL[s.stage] }} />
            </div>
            <div className={styles.osv}>
              {formatAmount(s.value)}
              <small>{formatAmount(s.expected)} exp.</small>
            </div>
          </div>
        ))}
        <div className={`${styles.osr} ${styles.total}`}>
          <div className={styles.osn}>Open</div>
          <div />
          <div className={styles.osv}>
            {formatAmount(open.value)}
            <small>{formatAmount(open.expected)} exp.</small>
          </div>
        </div>
      </div>
    </Panel>
  );
}
