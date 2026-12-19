import { useMutation, useQuery } from "@tanstack/react-query";
import { api, refreshAll } from "../api";
import type { Authored } from "../people";
import type { Stage } from "../rules";

export type Deal = Authored & {
  id: number;
  name: string;
  organization_id: number;
  organization_name: string;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string | null;
  position: number;
  is_late: boolean;
  expected_revenue: number;
};

export type DealInput = {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value: number | null;
  probability: number | null;
  close_date: string | null;
};

export type DealDeletePreview = { activities: number };

export type MoveResult = { deal: Deal; column: number[] };

export function useDeals() {
  return useQuery({ queryKey: ["deals"], queryFn: () => api.get<Deal[]>("/deals") });
}

export function useDeal(id: number) {
  return useQuery({ queryKey: ["deals", id], queryFn: () => api.get<Deal>(`/deals/${id}`) });
}

export function useDealDeletePreview(id: number) {
  return useQuery({
    queryKey: ["deals", id, "delete-preview"],
    queryFn: () => api.get<DealDeletePreview>(`/deals/${id}/delete-preview`),
    staleTime: 0,
  });
}

export function useSaveDeal() {
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: DealInput }) =>
      id ? api.put<Deal>(`/deals/${id}`, input) : api.post<Deal>("/deals", input),
    onSuccess: () => refreshAll(),
  });
}

export function useDeleteDeal() {
  return useMutation({
    mutationFn: (id: number) => api.delete(`/deals/${id}`),
    onSuccess: (_result, id) => refreshAll(["deals", id]),
  });
}

export function moveDeal(id: number, stage: Stage, index: number) {
  return api.post<MoveResult>(`/deals/${id}/move`, { stage, index });
}
