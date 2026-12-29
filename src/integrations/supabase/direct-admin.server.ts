import { createClient } from "@supabase/supabase-js";
import type { Database } from "./portable-types";
let client: ReturnType<typeof createClient<Database>> | undefined;
export const supabaseAdmin = new Proxy({} as ReturnType<typeof createClient<Database>>, { get(_, prop) {
  if (!client) {
    const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !key) throw new Error("Configuration Supabase administrateur manquante.");
    client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return Reflect.get(client, prop, client);
} });
