/** What the browser needs to sign in through Supabase. The built app puts it in the page it serves. */
export type AuthConfig = { supabaseUrl: string; supabasePublishableKey: string };

export const CONFIG_ELEMENT_ID = "accountable-config";

/** The config in the page, or null when there is none, as under Vite: then the local stand-in is used. */
export function readConfig(doc: Document = document): AuthConfig | null {
  const text = doc.getElementById(CONFIG_ELEMENT_ID)?.textContent;
  if (!text) return null;
  try {
    const config = JSON.parse(text) as Partial<AuthConfig>;
    if (typeof config.supabaseUrl !== "string" || typeof config.supabasePublishableKey !== "string") return null;
    return { supabaseUrl: config.supabaseUrl, supabasePublishableKey: config.supabasePublishableKey };
  } catch {
    return null;
  }
}
