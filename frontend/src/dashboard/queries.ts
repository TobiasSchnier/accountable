import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { TimelineEntry } from "../activities/queries";
import type { Stage } from "../rules";

export type StageFigures = { stage: Stage; count: number; value: number; expected: number };
export type MonthFigures = { month: string; revenue: number; won: number; lost: number };
export type FunnelStage = { stage: Stage; count: number; value: number; share: number | null };

export type Dashboard = {
  today: string;
  open: { value: number; count: number; late_count: number; expected: number; by_stage: StageFigures[] };
  won: { revenue: number; count: number; lost_count: number; win_rate: number | null };
  months: MonthFigures[];
  funnel: FunnelStage[];
  follow_ups: { overdue: TimelineEntry[]; today: TimelineEntry[]; upcoming: TimelineEntry[] };
  recent: TimelineEntry[];
};

export function useDashboard() {
  return useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/dashboard") });
}
