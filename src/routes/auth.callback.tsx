import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getSupabase } from "@/integrations/supabase/direct-client";
import { safeReturnTo } from "@/lib/auth-navigation";
import { isPredictorWinAdmin } from "@/lib/admin-access";
export const Route = createFileRoute("/auth/callback")({ component: Callback });
function Callback() {
  const [error, setError] = useState("");
  useEffect(() => { let active = true; void (async () => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has("error") || new URLSearchParams(window.location.hash.slice(1)).has("error")) throw new Error("Lien invalide ou expiré.");
      const auth = getSupabase().auth;
      const { data, error } = await auth.getSession(); if (error || !data.session) throw new Error("Lien expiré ou ouvert dans un autre navigateur. Connectez-vous ou demandez un nouveau lien.");
      const result = await auth.getUser(); if (result.error || !result.data.user?.email_confirmed_at) throw new Error("Confirmez votre adresse e-mail avant de continuer.");
      if (active) window.location.replace(isPredictorWinAdmin(result.data.user.email) ? "/admin" : safeReturnTo(params.get("returnTo")));
    } catch (e) { if (active) setError(e instanceof Error ? e.message : "Connexion impossible."); }
  })(); return () => { active = false; }; }, []);
  return <main className="access-gate"><div className="access-gate-card"><h1>{error ? "Connexion à terminer" : "Connexion sécurisée…"}</h1>{error ? <><p role="alert">{error}</p><Link to="/connexion" className="primary-button">Revenir à la connexion</Link></> : <p role="status">Vérification de votre compte Supabase.</p>}</div></main>;
}
