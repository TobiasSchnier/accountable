import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import type { Me } from "../people";
import type { AuthClient } from "./client";

/** "unavailable": signed in, but who it is couldn't be loaded, as when the server can't be reached. */
export type SessionStatus = "loading" | "signedOut" | "signedIn" | "unavailable";

function statusOf(hasToken: boolean | null, loaded: boolean, failed: boolean): SessionStatus {
  if (hasToken === false) return "signedOut";
  if (loaded) return "signedIn";
  return failed ? "unavailable" : "loading";
}

export type Session = {
  status: SessionStatus;
  /** The signed-in person, once loaded. */
  person: Me | null;
  isLocal: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

/** Tracks whether someone is signed in, and who, from GET /api/me. Signing out forgets every loaded record. */
export function AuthProvider({ client, children }: { client: AuthClient; children: ReactNode }) {
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);

  useEffect(() => {
    let current = true;
    client.token().then((token) => current && setHasToken(token !== null));
    const stop = client.onChange((signedIn) => {
      if (!signedIn) queryClient.clear();
      setHasToken(signedIn);
    });
    return () => {
      current = false;
      stop();
    };
  }, [client, queryClient]);

  const me = useQuery({ queryKey: ["me"], queryFn: () => api.get<Me>("/me"), enabled: hasToken === true });

  const signIn = useCallback((email: string, password: string) => client.signIn(email, password), [client]);
  const signOut = useCallback(() => client.signOut(), [client]);

  const value = useMemo<Session>(() => {
    const status = statusOf(hasToken, hasToken === true && !!me.data, me.isError);
    return { status, person: me.data ?? null, isLocal: client.isLocal, signIn, signOut };
  }, [hasToken, me.data, me.isError, client.isLocal, signIn, signOut]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs an AuthProvider around it.");
  return session;
}
