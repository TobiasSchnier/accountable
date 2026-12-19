import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readConfig, type AuthConfig } from "./config";

export type SignInFailure = "no-match" | "unreachable";

/** Why signing in failed: the email and password don't match, or the sign-in service couldn't be reached. */
export class SignInError extends Error {
  kind: SignInFailure;

  constructor(kind: SignInFailure) {
    super(kind === "no-match" ? "That email and password don't match." : "Couldn't reach the sign-in service.");
    this.name = "SignInError";
    this.kind = kind;
  }
}

/** Signs in and out, and gives the current token. Supabase in the built app, the local stand-in under Vite. */
export interface AuthClient {
  readonly isLocal: boolean;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** The current access token, or null when signed out. */
  token(): Promise<string | null>;
  /** Calls `listener` whenever someone signs in or out. Returns a function that stops it. */
  onChange(listener: (signedIn: boolean) => void): () => void;
}

export const LOCAL_TOKEN_KEY = "accountable-local-token";

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The stand-in for `npm run dev` and the tests: the backend signs a token, which is kept in local storage. */
export function createLocalClient(): AuthClient {
  const listeners = new Set<(signedIn: boolean) => void>();
  const notify = (signedIn: boolean) => listeners.forEach((listener) => listener(signedIn));

  return {
    isLocal: true,
    async signIn(email, password) {
      let response: Response;
      try {
        response = await fetch("/api/local-sign-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
      } catch {
        throw new SignInError("unreachable");
      }
      if (response.status === 400) throw new SignInError("no-match");
      if (!response.ok) throw new SignInError("unreachable");
      const { access_token } = (await response.json()) as { access_token: string };
      localStorage.setItem(LOCAL_TOKEN_KEY, access_token);
      notify(true);
    },
    async signOut() {
      try {
        localStorage.removeItem(LOCAL_TOKEN_KEY);
      } catch {
        // Storage can't be written: the token goes when the tab closes.
      }
      notify(false);
    },
    async token() {
      return readStorage(LOCAL_TOKEN_KEY);
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Supabase Auth with an email and password. Supabase keeps the session in local storage and refreshes it. */
export function createSupabaseClient(config: AuthConfig, supabase?: SupabaseClient): AuthClient {
  const client = supabase ?? createClient(config.supabaseUrl, config.supabasePublishableKey);
  return {
    isLocal: false,
    async signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (!error) return;
      // Supabase answers 400 for a wrong email or password, and status 0 when it couldn't be reached.
      throw new SignInError(error.status === 400 ? "no-match" : "unreachable");
    },
    async signOut() {
      await client.auth.signOut({ scope: "local" });
    },
    async token() {
      const { data } = await client.auth.getSession();
      return data.session?.access_token ?? null;
    },
    onChange(listener) {
      const { data } = client.auth.onAuthStateChange((_event, session) => listener(session !== null));
      return () => data.subscription.unsubscribe();
    },
  };
}

export function createAuthClient(config: AuthConfig | null = readConfig()): AuthClient {
  return config ? createSupabaseClient(config) : createLocalClient();
}

/** The app's one client, which `api.ts` asks for the token. */
export const authClient = createAuthClient();
