import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { vi } from "vitest";
import { authClient, LOCAL_TOKEN_KEY, type AuthClient } from "./auth/client";
import { AuthProvider } from "./auth/session";
import type { Me } from "./people";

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

export const DANA: Me = {
  id: "local-dana-ortiz",
  name: "Dana Ortiz",
  email: "dana@accountable.example",
  initials: "DO",
};

/** An auth client that answers as told, for what the local stand-in can't show, such as Supabase's note. */
export function fakeAuthClient(overrides: Partial<AuthClient> = {}): AuthClient {
  return {
    isLocal: false,
    signIn: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    token: vi.fn(async () => "fake-token"),
    onChange: () => () => {},
    ...overrides,
  };
}

/**
 * Renders inside a query client and the session, with the app's own local auth client: signed in with a token in
 * local storage, or signed out without one. Answer "GET /api/me" with `mockApi` to finish signing in.
 */
export function renderWithSession(
  ui: ReactNode,
  { signedIn = true, client = authClient }: { signedIn?: boolean; client?: AuthClient } = {},
) {
  if (signedIn) localStorage.setItem(LOCAL_TOKEN_KEY, "test-token");
  else localStorage.removeItem(LOCAL_TOKEN_KEY);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider client={client}>{ui}</AuthProvider>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
}
