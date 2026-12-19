import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { Stage, Status } from "../rules";

/** Where the text matched in the name, in characters: the part to show in semibold. */
export type Match = { start: number; end: number };

export type OrganizationHit = { id: number; name: string; industry: string | null; match: Match };
export type ContactHit = {
  id: number;
  name: string;
  organization_name: string | null;
  status: Status;
  match: Match;
};
export type DealHit = {
  id: number;
  name: string;
  organization_name: string;
  stage: Stage;
  value: number;
  match: Match;
};

type Group<T> = { results: T[]; total: number };

export type SearchResults = {
  organizations: Group<OrganizationHit>;
  contacts: Group<ContactHit>;
  deals: Group<DealHit>;
};

export function useSearch(text: string) {
  const q = text.trim();
  return useQuery({
    queryKey: ["search", q],
    queryFn: () => api.get<SearchResults>(`/search?q=${encodeURIComponent(q)}`),
    enabled: q !== "",
    // While the next letters are looked up, the last results stay, so the panel doesn't flicker.
    placeholderData: keepPreviousData,
  });
}
