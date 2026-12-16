import { useNavigate } from "react-router";
import { formatAmount, formatAmountShort } from "../format";
import { Panel } from "../ui/Panel";
import type { FunnelStage } from "./queries";

const FILL = {
  New: "var(--stage-new)",
  Qualified: "var(--stage-qualified)",
  Proposal: "var(--stage-proposal)",
  Negotiation: "var(--stage-negotiation)",
  Won: "var(--stage-won)",
  Lost: "var(--stage-lost)",
};
const INK = {
  New: "var(--ink)",
  Qualified: "var(--ink)",
  Proposal: "var(--ink)",
  Negotiation: "var(--on-fill)",
  Won: "var(--stage-won-ink)",
  Lost: "var(--ink)",
};

/**
 * The pipeline as a funnel flowing left to right: each section's height follows the value of the
 * open and won deals that reached that stage. Clicking a stage opens the Pipeline.
 */
export function Funnel({ funnel }: { funnel: FunnelStage[] }) {
  const navigate = useNavigate();
  const width = 720;
  const height = 210;
  const mid = 112;
  const maxHeight = 150;
  const step = width / funnel.length;
  const max = Math.max(...funnel.map((f) => f.value), 1);
  const h = (value: number) => Math.max(18, (value / max) * maxHeight);
  const summary =
    "Pipeline funnel, the value of the open and won deals that reached each stage: " +
    funnel
      .map(
        (f, i) =>
          `${f.stage}, ${dealCount(f.count)}, ${formatAmount(f.value)}${i && f.share !== null ? `, ${f.share}% of ${funnel[i - 1].stage}` : ""}`,
      )
      .join("; ") +
    ".";

  return (
    <Panel title="Pipeline funnel" meta="Value of the open and won deals that reached each stage">
      <p className="sr-only">{summary}</p>
      <svg
        width="100%"
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden={false}
        role="group"
        aria-label="Pipeline funnel"
        data-testid="funnel"
        style={{ display: "block", overflow: "visible" }}
      >
        {funnel.map((f, i) => {
          const a = h(f.value);
          const b = funnel[i + 1] ? h(funnel[i + 1].value) : a;
          const x0 = i * step + (i ? 2 : 0);
          const x1 = (i + 1) * step - (i < funnel.length - 1 ? 2 : 0);
          const open = () => navigate("/pipeline");
          return (
            <g
              key={f.stage}
              role="link"
              tabIndex={0}
              aria-label={`${f.stage}: ${dealCount(f.count)}, ${formatAmount(f.value)}. Open the pipeline`}
              onClick={open}
              onKeyDown={(e) => e.key === "Enter" && open()}
              style={{ cursor: "pointer", outline: "none" }}
              className="funnel-stage"
              data-stage={f.stage}
            >
              <title>{`${f.stage}: ${formatAmount(f.value)}`}</title>
              <rect x={x0} y={0} width={x1 - x0} height={height} fill="transparent" />
              <polygon
                points={`${x0},${mid - a / 2} ${x1},${mid - b / 2} ${x1},${mid + b / 2} ${x0},${mid + a / 2}`}
                fill={FILL[f.stage]}
              />
              <text
                x={x0 + 12}
                y={mid + 5}
                fontFamily="JetBrains Mono"
                fontSize={13}
                fontWeight={600}
                fill={INK[f.stage]}
              >
                {formatAmountShort(f.value)}
              </text>
              <text x={x0 + 2} y={16} fontFamily="Instrument Sans" fontSize={13} fontWeight={600} fill="var(--ink)">
                {f.stage}
              </text>
              <text x={x0 + 2} y={32} fontFamily="JetBrains Mono" fontSize={11.5} fill="var(--muted)">
                {dealCount(f.count)}
              </text>
              <text x={x0 + 2} y={height - 6} fontFamily="JetBrains Mono" fontSize={11.5} fill="var(--muted)">
                {i === 0 ? "open and won" : f.share === null ? "" : `${f.share}% of ${funnel[i - 1].stage}`}
              </text>
            </g>
          );
        })}
      </svg>
    </Panel>
  );
}

function dealCount(count: number): string {
  return `${count} ${count === 1 ? "deal" : "deals"}`;
}
