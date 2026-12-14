import type { ReactNode } from "react";

/** Recharts' tooltip, drawn in the brand. */
export function ChartTooltip({ active, title, lines }: { active?: boolean; title: string; lines: ReactNode[] }) {
  if (!active) return null;
  return (
    <div className="chart-tooltip">
      <div className="label">{title}</div>
      {lines.map((line, i) => (
        <div key={i} className="mono">
          {line}
        </div>
      ))}
    </div>
  );
}
