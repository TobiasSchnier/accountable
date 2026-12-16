import { afterEach, vi } from "vitest";
import { api, ApiError, queryClient, refreshAll } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
  queryClient.clear();
});

/** Answers every request with this response, and records what was sent. */
function respond(response: () => Response) {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => response());
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

test("a GET goes to /api and returns the JSON, with no body", async () => {
  const fetch = respond(() => json([{ id: 1 }]));
  await expect(api.get("/deals")).resolves.toEqual([{ id: 1 }]);
  expect(fetch).toHaveBeenCalledWith("/api/deals", { method: "GET", headers: undefined, body: undefined });
});

test("a body is sent as JSON", async () => {
  const fetch = respond(() => json({ id: 7 }));
  await api.put("/deals/7", { name: "Fleet" });
  expect(fetch).toHaveBeenCalledWith("/api/deals/7", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: '{"name":"Fleet"}',
  });
  await api.patch("/deals/7", { stage: "Won" });
  expect(fetch.mock.calls[1][1]).toMatchObject({ method: "PATCH", body: '{"stage":"Won"}' });
});

test("a POST with no body sends an empty object", async () => {
  const fetch = respond(() => json({}));
  await api.post("/reset");
  expect(fetch.mock.calls[0][1]).toMatchObject({ method: "POST", body: "{}" });
});

test("a 204 resolves with nothing", async () => {
  respond(() => new Response(null, { status: 204 }));
  await expect(api.delete("/deals/7")).resolves.toBeUndefined();
});

test("a 422 carries the server's message and the per-field messages", async () => {
  respond(() => json({ detail: "Check the highlighted fields.", errors: { name: "Required." } }, 422));
  const error = await failure(api.post("/deals", {}));
  expect(error.status).toBe(422);
  expect(error.message).toBe("Check the highlighted fields.");
  expect(error.fields).toEqual({ name: "Required." });
});

test("an error without a readable message says which status failed", async () => {
  respond(() => new Response("Internal Server Error", { status: 500 }));
  const error = await failure(api.get("/deals"));
  expect(error.status).toBe(500);
  expect(error.message).toBe("Request failed (500).");
  expect(error.fields).toEqual({});
});

test("when the server can't be reached it says so", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );
  const error = await failure(api.get("/deals"));
  expect(error.status).toBe(0);
  expect(error.message).toBe("Couldn't reach the server.");
});

test("refreshAll refreshes every query except the deleted record's own", async () => {
  queryClient.setQueryData(["deals"], []);
  queryClient.setQueryData(["deals", 12], {});
  queryClient.setQueryData(["deals", 12, "timeline"], []);
  queryClient.setQueryData(["deals", 13], {});
  queryClient.setQueryData(["contacts", 12], {});

  await refreshAll(["deals", 12]);

  const invalidated = (key: unknown[]) => queryClient.getQueryState(key)?.isInvalidated;
  expect(invalidated(["deals"])).toBe(true);
  expect(invalidated(["deals", 12])).toBe(false);
  expect(invalidated(["deals", 12, "timeline"])).toBe(false);
  expect(invalidated(["deals", 13])).toBe(true);
  expect(invalidated(["contacts", 12])).toBe(true);
});

test("refreshAll with nothing deleted refreshes everything", async () => {
  queryClient.setQueryData(["deals", 12], {});
  await refreshAll();
  expect(queryClient.getQueryState(["deals", 12])?.isInvalidated).toBe(true);
});
