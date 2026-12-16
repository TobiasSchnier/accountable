import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { format } from "date-fns";
import { formatMonth, parseDate } from "../format";
import { Panel } from "../ui/Panel";
import { ChartTooltip } from "./ChartTooltip";
import type { MonthFigures } from "./queries";
import styles from "./Dashboard.module.css";

const AXIS = { fontSize: 10.5, fill: "var(--muted)", fontFamily: "JetBrains Mono, monospace" };

/** The number of deals won and lost each month, side by side. */
export function WonLostChart({ months }: { months: MonthFigures[] }) {
  const won = months.reduce((s, m) => s + m.won, 0);
  const lost = months.reduce((s, m) => s + m.lost, 0);
  const summary =
    `Deals won and lost per month over the last 12 months: ${won} won and ${lost} lost. ` +
    months.map((m) => `${formatMonth(m.month)}: ${m.won} won, ${m.lost} lost`).join("; ") +
    ".";
  return (
    <Panel
      title="Deals won and lost"
      actions={
        <div className={styles.legend} aria-hidden>
          <span>
            <i style={{ background: "var(--green)" }} />
            Won
          </span>
          <span>
            <i style={{ background: "var(--stage-lost)" }} />
            Lost
          </span>
        </div>
      }
    >
      <p className="sr-only">{summary}</p>
      <div aria-hidden data-testid="won-lost-chart">
        <BarChart
          responsive
          accessibilityLayer={false}
          tabIndex={-1}
          style={{ width: "100%", height: 198 }}
          data={months}
          margin={{ top: 8, right: 4, bottom: 0, left: -18 }}
          barGap={2}
          barCategoryGap="22%"
        >
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="month"
            tickFormatter={(month: string) => format(parseDate(month), "MMMMM")}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            interval={0}
          />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: "var(--chart-cursor)" }}
            content={({ active, payload }) => {
              const m = payload?.[0]?.payload as MonthFigures | undefined;
              return m ? (
                <ChartTooltip active={active} title={formatMonth(m.month)} lines={[`${m.won} won`, `${m.lost} lost`]} />
              ) : null;
            }}
          />
          <Bar
            dataKey="won"
            name="Won"
            fill="var(--green)"
            radius={[3, 3, 0, 0]}
            maxBarSize={9}
            isAnimationActive={false}
          />
          <Bar
            dataKey="lost"
            name="Lost"
            fill="var(--stage-lost)"
            radius={[3, 3, 0, 0]}
            maxBarSize={9}
            isAnimationActive={false}
          />
        </BarChart>
      </div>
    </Panel>
  );
}
