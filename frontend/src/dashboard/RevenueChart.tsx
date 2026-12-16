import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { format } from "date-fns";
import { formatAmount, formatAmountShort, formatMonth, parseDate } from "../format";
import { Panel } from "../ui/Panel";
import { ChartTooltip } from "./ChartTooltip";
import type { MonthFigures } from "./queries";
import styles from "./Dashboard.module.css";

const AXIS = { fontSize: 10.5, fill: "var(--muted)", fontFamily: "JetBrains Mono, monospace" };

/** Revenue won per month over the last 12 months: a Sea Green line with the one gradient under it. */
export function RevenueChart({ months }: { months: MonthFigures[] }) {
  const current = months[months.length - 1];
  const previous = months[months.length - 2];
  const monthName = (m: MonthFigures) => format(parseDate(m.month), "MMMM");
  const best = months.reduce((a, b) => (b.revenue > a.revenue ? b : a), months[0]);
  const summary =
    `Revenue won per month over the last 12 months, ${formatAmount(months.reduce((s, m) => s + m.revenue, 0))} in all. ` +
    `Highest in ${formatMonth(best.month)} with ${formatAmount(best.revenue)}. ` +
    months.map((m) => `${formatMonth(m.month)}: ${formatAmount(m.revenue)}`).join(", ") +
    ".";

  return (
    <Panel title="Revenue won" meta="Last 12 months">
      <div className={styles.bigfig}>
        <span className={styles.bigValue} data-testid="revenue-this-month">
          {formatAmount(current.revenue)}
        </span>
        <span className={styles.bigSub}>
          in {monthName(current)} so far, {formatAmount(previous.revenue)} in {monthName(previous)}
        </span>
      </div>
      <p className="sr-only">{summary}</p>
      <div aria-hidden data-testid="revenue-chart">
        <AreaChart
          responsive
          accessibilityLayer={false}
          tabIndex={-1}
          style={{ width: "100%", height: 214 }}
          data={months}
          margin={{ top: 8, right: 20, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id="revenueFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--green)" stopOpacity={0.28} />
              <stop offset="1" stopColor="var(--green)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="month"
            tickFormatter={formatMonth}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            interval={0}
            padding={{ left: 0, right: 0 }}
          />
          <YAxis
            tickFormatter={formatAmountShort}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            width={52}
            tickCount={5}
          />
          <Tooltip
            cursor={{ stroke: "var(--tick)", strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              const m = payload?.[0]?.payload as MonthFigures | undefined;
              return m ? (
                <ChartTooltip
                  active={active}
                  title={formatMonth(m.month)}
                  lines={[formatAmount(m.revenue), `${m.won} ${m.won === 1 ? "deal" : "deals"} won`]}
                />
              ) : null;
            }}
          />
          <Area
            type="linear"
            dataKey="revenue"
            stroke="var(--green)"
            strokeWidth={3}
            fill="url(#revenueFill)"
            activeDot={{ r: 5, stroke: "var(--panel)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </div>
    </Panel>
  );
}
