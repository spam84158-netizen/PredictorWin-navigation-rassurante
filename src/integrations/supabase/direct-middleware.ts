import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./portable-types";
const SERVER_SUPABASE_URL = "https://edthyhjociayomquyevh.supabase.co";
const SERVER_SUPABASE_KEY = "sb_publishable_qumCsyI_4HC_qLTv7q3TmQ_8tzz1CEd";
function serverSupabaseConfig() {
  const env = typeof process !== "undefined" ? process.env : {};
  return {
    url: env["SUPABASE_URL"] || env["VITE_SUPABASE_URL"] || SERVER_SUPABASE_URL,
    key: env["SUPABASE_PUBLISHABLE_KEY"] || env["SUPABASE_ANON_KEY"] || env["VITE_SUPABASE_PUBLISHABLE_KEY"] || env["VITE_SUPABASE_ANON_KEY"] || SERVER_SUPABASE_KEY,
  };
}

/**
 * Authentifie les Server Functions des deux côtés :
 * le middleware client transmet le jeton de session, puis le serveur le vérifie
 * auprès de Supabase avant d'exécuter l'opération.
 */
export const requireSupabaseAuth = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    const { getSupabase } = await import("./direct-client");
    const { data, error } = await getSupabase().auth.getSession();
    if (error) throw new Error("Votre session ne peut pas être lue. Reconnectez-vous.");
    const token = data.session?.access_token;
    if (!token) throw new Error("Connectez-vous pour continuer.");
    return next({ headers: { Authorization: `Bearer ${token}` } });
  })
  .server(async ({ next }) => {
    // Reuse the public Supabase configuration used by the browser client.
    // Node hosts do not always expose VITE_* values through process.env at runtime.
    const { url, key } = serverSupabaseConfig();
    if (!url || !key) throw new Error("Configuration Supabase serveur manquante.");
    const header = getRequest().headers.get("authorization");
    if (!header?.startsWith("Bearer ")) throw new Error("Connectez-vous pour continuer.");
    const token = header.slice(7);
    const supabase = createClient<Database>(url, key, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) throw new Error("Session expirée. Reconnectez-vous.");
    if (!data.user.email_confirmed_at) throw new Error("Confirmez votre adresse e-mail avant de continuer.");
    const email = (data.user.email ?? "").trim().toLowerCase();
    const admins = ["spam84158@gmail.com", "mael91420@gmail.com", "halowedyuiiirei@gmail.com"];
    if (!admins.includes(email)) {
      const { data: banned, error: banError } = await (supabase as any).rpc("predictorwin_is_banned");
      if (banError) throw new Error("Le statut de votre compte ne peut pas être vérifié. Réessayez.");
      if (banned) throw new Error("Votre compte PredictorWin est temporairement suspendu. Contactez l’administration.");
    }
    return next({
      context: {
        supabase,
        userId: data.user.id,
        claims: { sub: data.user.id, email: data.user.email ?? "" },
      },
    });
  });

// Alias conservé pour les éventuels imports existants.
export const attachSupabaseAuth = requireSupabaseAuth;
