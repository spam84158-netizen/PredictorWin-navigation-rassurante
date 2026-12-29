import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./portable-types";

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
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["SUPABASE_ANON_KEY"];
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
      const { supabaseAdmin } = await import("./direct-admin.server");
      const { data: ban, error: banError } = await (supabaseAdmin as any)
        .from("predictorwin_account_bans").select("user_id").eq("user_id", data.user.id).maybeSingle();
      if (banError && banError.code !== "42P01") throw new Error("Le statut de votre compte ne peut pas être vérifié. Réessayez.");
      if (ban) throw new Error("Votre compte PredictorWin est temporairement suspendu. Contactez l’administration.");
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
