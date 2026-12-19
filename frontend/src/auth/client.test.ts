import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, vi } from "vitest";
import { mockApi } from "../test-utils";
import { createAuthClient, createLocalClient, createSupabaseClient, LOCAL_TOKEN_KEY, SignInError } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function failure(promise: Promise<unknown>): Promise<SignInError> {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(SignInError);
  return error as SignInError;
}

test("without a config the app uses the local stand-in", () => {
  expect(createAuthClient(null).isLocal).toBe(true);
  expect(createAuthClient({ supabaseUrl: "https://x.supabase.example", supabasePublishableKey: "k" }).isLocal).toBe(
    false,
  );
});

test("the local client signs in, keeps the token and signs out, telling listeners each time", async () => {
  const calls = mockApi({ "POST /api/local-sign-in": { access_token: "dana-token" } });
  const client = createLocalClient();
  const changes: boolean[] = [];
  const stop = client.onChange((signedIn) => changes.push(signedIn));

  expect(await client.token()).toBeNull();
  await client.signIn("dana@accountable.example", "accountable");
  expect(calls[0].body).toEqual({ email: "dana@accountable.example", password: "accountable" });
  expect(await client.token()).toBe("dana-token");
  expect(localStorage.getItem(LOCAL_TOKEN_KEY)).toBe("dana-token");

  await client.signOut();
  expect(await client.token()).toBeNull();
  expect(changes).toEqual([true, false]);

  stop();
  await client.signOut();
  expect(changes).toEqual([true, false]);
});

test("the local client tells a wrong password from a server it can't reach", async () => {
  const client = createLocalClient();
  mockApi({ "POST /api/local-sign-in": () => ({ status: 400, body: { detail: "No match." } }) });
  expect((await failure(client.signIn("dana@accountable.example", "wrong"))).kind).toBe("no-match");
  mockApi({ "POST /api/local-sign-in": () => ({ status: 502, body: {} }) });
  expect((await failure(client.signIn("dana@accountable.example", "accountable"))).kind).toBe("unreachable");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );
  expect((await failure(client.signIn("dana@accountable.example", "accountable"))).kind).toBe("unreachable");
});

/** A stand-in for Supabase's own client, with only the auth calls the app makes. */
function fakeSupabase(signInError: { status: number } | null) {
  let listener: ((event: string, session: unknown) => void) | undefined;
  const unsubscribe = vi.fn();
  const auth = {
    signInWithPassword: vi.fn(async () => ({ error: signInError })),
    signOut: vi.fn(async () => ({ error: null })),
    getSession: vi.fn(async () => ({ data: { session: { access_token: "supabase-token" } } })),
    onAuthStateChange: vi.fn((callback: typeof listener) => {
      listener = callback;
      return { data: { subscription: { unsubscribe } } };
    }),
  };
  const emit = (session: unknown) => listener?.("SIGNED_IN", session);
  return { supabase: { auth } as unknown as SupabaseClient, auth, emit, unsubscribe };
}

const config = { supabaseUrl: "https://project.supabase.example", supabasePublishableKey: "sb_publishable_x" };

test("the Supabase client signs in with the email and password, and gives Supabase's token", async () => {
  const { supabase, auth } = fakeSupabase(null);
  const client = createSupabaseClient(config, supabase);
  await client.signIn("dana@team.example", "secret");
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "dana@team.example", password: "secret" });
  expect(await client.token()).toBe("supabase-token");
  await client.signOut();
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
});

test("the Supabase client tells a wrong password from a service it can't reach", async () => {
  const wrong = createSupabaseClient(config, fakeSupabase({ status: 400 }).supabase);
  expect((await failure(wrong.signIn("dana@team.example", "wrong"))).kind).toBe("no-match");
  const offline = createSupabaseClient(config, fakeSupabase({ status: 0 }).supabase);
  expect((await failure(offline.signIn("dana@team.example", "secret"))).kind).toBe("unreachable");
});

test("the Supabase client passes on sign-ins and sign-outs, until told to stop", () => {
  const { supabase, emit, unsubscribe } = fakeSupabase(null);
  const changes: boolean[] = [];
  const stop = createSupabaseClient(config, supabase).onChange((signedIn) => changes.push(signedIn));
  emit({ access_token: "t" });
  emit(null);
  expect(changes).toEqual([true, false]);
  stop();
  expect(unsubscribe).toHaveBeenCalled();
});
