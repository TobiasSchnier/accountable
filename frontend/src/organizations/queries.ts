import { useMutation, useQuery } from "@tanstack/react-query";
import { api, refreshAll } from "../api";
import type { Authored } from "../people";
import type { Stage, Status } from "../rules";

export type Organization = Authored & {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
};

export type OrganizationListItem = Organization & {
  contact_count: number;
  open_deal_count: number;
  open_value: number;
};

export type OrganizationDetail = Organization & {
  contacts: { id: number; name: string; job_title: string | null; status: Status }[];
  deals: {
    id: number;
    name: string;
    stage: Stage;
    value: number;
    probability: number;
    close_date: string | null;
    is_late: boolean;
  }[];
};

export type OrganizationInput = {
  name: string;
  website: string;
  industry: string;
  notes: string;
};

export type OrganizationDeletePreview = { contacts: number; deals: number; activities: number };

export function useOrganizations() {
  return useQuery({ queryKey: ["organizations"], queryFn: () => api.get<OrganizationListItem[]>("/organizations") });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: ["organizations", id],
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
  });
}

export function useIndustries() {
  return useQuery({ queryKey: ["industries"], queryFn: () => api.get<string[]>("/industries") });
}

export function useOrganizationDeletePreview(id: number) {
  return useQuery({
    queryKey: ["organizations", id, "delete-preview"],
    queryFn: () => api.get<OrganizationDeletePreview>(`/organizations/${id}/delete-preview`),
    staleTime: 0,
  });
}

export function useSaveOrganization() {
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: OrganizationInput }) =>
      id ? api.put<Organization>(`/organizations/${id}`, input) : api.post<Organization>("/organizations", input),
    onSuccess: () => refreshAll(),
  });
}

export function useDeleteOrganization() {
  return useMutation({
    mutationFn: (id: number) => api.delete(`/organizations/${id}`),
    onSuccess: (_result, id) => refreshAll(["organizations", id]),
  });
}
