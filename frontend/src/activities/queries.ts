import { useMutation, useQuery } from "@tanstack/react-query";
import { api, refreshAll } from "../api";
import type { Authored } from "../people";
import type { ActivityType, LoggedType, Stage } from "../rules";

export type TimelineEntry = Authored & {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  contact_name: string | null;
  deal_name: string | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  from_stage: Stage | null;
  to_stage: Stage | null;
};

export type ActivityInput = {
  type: LoggedType;
  description: string;
  occurred_at: string | null;
  follow_up_date: string | null;
  done: boolean;
};

export type Target = { contactId?: number; dealId?: number };

function timelineKey({ contactId, dealId }: Target) {
  return contactId !== undefined ? ["contacts", contactId, "timeline"] : ["deals", dealId, "timeline"];
}

export function useTimeline(target: Target) {
  const path =
    target.contactId !== undefined ? `/contacts/${target.contactId}/timeline` : `/deals/${target.dealId}/timeline`;
  return useQuery({ queryKey: timelineKey(target), queryFn: () => api.get<TimelineEntry[]>(path) });
}

export function useSaveActivity() {
  return useMutation({
    mutationFn: ({ id, target, input }: { id?: number; target?: Target; input: ActivityInput }) =>
      id
        ? api.put<TimelineEntry>(`/activities/${id}`, input)
        : api.post<TimelineEntry>("/activities", {
            ...input,
            contact_id: target?.contactId ?? null,
            deal_id: target?.dealId ?? null,
          }),
    onSuccess: () => refreshAll(),
  });
}

export function useMarkDone() {
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api.patch<TimelineEntry>(`/activities/${id}`, { done }),
    onSuccess: () => refreshAll(),
  });
}

export function useDeleteActivity() {
  return useMutation({ mutationFn: (id: number) => api.delete(`/activities/${id}`), onSuccess: () => refreshAll() });
}
