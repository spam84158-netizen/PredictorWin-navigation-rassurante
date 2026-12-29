import { createClient } from "@supabase/supabase-js";
import type { Database } from "./portable-types";

const PUBLIC_SUPABASE_URL = "https://edthyhjociayomquyevh.supabase.co";
const PUBLIC_SUPABASE_KEY = "sb_publishable_qumCsyI_4HC_qLTv7q3TmQ_8tzz1CEd";

export function publicSupabaseConfig() {
  const server = typeof window === "undefined" && typeof process !== "undefined" ? process.env : {};
  const url = import.meta.env["VITE_SUPABASE_URL"] || server["SUPABASE_URL"] || PUBLIC_SUPABASE_URL;
  const key =
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    import.meta.env["VITE_SUPABASE_ANON_KEY"] ||
    server["SUPABASE_PUBLISHABLE_KEY"] ||
    server["SUPABASE_ANON_KEY"] ||
    PUBLIC_SUPABASE_KEY;
  return { url, key };
}
export function isSupabaseConfigured() { const { url, key } = publicSupabaseConfig(); return Boolean(url && key); }
let client: ReturnType<typeof createClient<Database>> | undefined;
export function getSupabase() {
  if (!client) {
    const { url, key } = publicSupabaseConfig();
    if (!url || !key) throw new Error("Renseignez VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY dans votre environnement.");
    client = createClient<Database>(url, key, { auth: { persistSession: typeof window !== "undefined", autoRefreshToken: typeof window !== "undefined", detectSessionInUrl: true, flowType: "pkce" } });
  }
  return client;
}
export const supabase = new Proxy({} as ReturnType<typeof getSupabase>, { get(_, prop) { const c = getSupabase(); return Reflect.get(c, prop, c); } });
