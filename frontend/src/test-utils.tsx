import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { vi } from "vitest";

type Handler = (body: unknown) => { status: number; body?: unknown };

/** Answers `fetch` from a table of "METHOD /api/path" handlers, and records each request. */
export function mockApi(routes: Record<string, unknown | Handler>) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path: url, body });
      const route = routes[`${method} ${url}`];
      if (route === undefined) return new Response(JSON.stringify({ detail: "Not found." }), { status: 404 });
      const result = typeof route === "function" ? (route as Handler)(body) : { status: 200, body: route };
      return new Response(result.status === 204 ? null : JSON.stringify(result.body), { status: result.status });
    }),
  );
  return calls;
}

export function renderWithClient(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}
