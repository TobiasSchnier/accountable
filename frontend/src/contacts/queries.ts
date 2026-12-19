import { useMutation, useQuery } from "@tanstack/react-query";
import { api, refreshAll } from "../api";
import type { Authored } from "../people";
import type { Stage, Status } from "../rules";

export type Contact = Authored & {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
};

export type ContactDetail = Contact & {
  deals: {
    id: number;
    name: string;
    organization_name: string;
    stage: Stage;
    value: number;
    probability: number;
    close_date: string | null;
    is_late: boolean;
  }[];
};

export type ContactInput = {
  name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: number | null;
  status: Status;
};

export type ContactDeletePreview = { activities: number; deals: number };

export function useContacts() {
  return useQuery({ queryKey: ["contacts"], queryFn: () => api.get<Contact[]>("/contacts") });
}

export function useContact(id: number) {
  return useQuery({ queryKey: ["contacts", id], queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) });
}

export function useContactDeletePreview(id: number) {
  return useQuery({
    queryKey: ["contacts", id, "delete-preview"],
    queryFn: () => api.get<ContactDeletePreview>(`/contacts/${id}/delete-preview`),
    staleTime: 0,
  });
}

export function useSaveContact() {
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: ContactInput }) =>
      id ? api.put<Contact>(`/contacts/${id}`, input) : api.post<Contact>("/contacts", input),
    onSuccess: () => refreshAll(),
  });
}

export function useDeleteContact() {
  return useMutation({
    mutationFn: (id: number) => api.delete(`/contacts/${id}`),
    onSuccess: (_result, id) => refreshAll(["contacts", id]),
  });
}
