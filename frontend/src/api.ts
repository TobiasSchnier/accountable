import { QueryClient } from "@tanstack/react-query";
import { authClient } from "./auth/client";

export type FieldErrors = Record<string, string>;

/** Thrown for any response that isn't 2xx. `fields` holds the per-field messages of a 422. */
export class ApiError extends Error {
  status: number;
  fields: FieldErrors;

  constructor(status: number, message: string, fields: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

export function isSignedOut(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

async function headers(body: unknown): Promise<Record<string, string>> {
  const token = await authClient.token();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body === undefined ? {} : { "Content-Type": "application/json" }),
  };
}

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: await headers(body),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Couldn't reach the server.");
  }
  if (response.status === 401) {
    // The session ended: the app shows the sign-in screen at the same address.
    await authClient.signOut();
    throw new ApiError(401, "Sign in to continue.");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof data?.detail === "string" ? data.detail : `Request failed (${response.status}).`;
    throw new ApiError(response.status, message, data?.errors ?? {});
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: <T = void>(path: string) => request<T>("DELETE", path),
};

export const queryClient = new QueryClient({
  defaultOptions: {
    // A refused token isn't asked again, so an ended session goes straight to the sign-in screen.
    // Coming back to the tab shows other people's changes (concern 20).
    queries: {
      staleTime: 10_000,
      refetchOnWindowFocus: true,
      retry: (failures, error) => !isSignedOut(error) && failures < 1,
    },
  },
});

/**
 * Every saved change refreshes every query: with a few hundred records this is quick and never stale.
 * After a delete, pass the deleted record as `gone`, such as ["deals", 12], so its own queries
 * (its page, timeline and delete preview) aren't asked for again.
 */
export function refreshAll(gone?: readonly [kind: string, id: number]) {
  const isGone = (key: readonly unknown[]) => !!gone && key[0] === gone[0] && key[1] === gone[1];
  return queryClient.invalidateQueries({ predicate: (query) => !isGone(query.queryKey) });
}
