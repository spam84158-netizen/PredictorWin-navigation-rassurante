import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { getSupabase, isSupabaseConfigured } from "@/integrations/supabase/direct-client";
import { Layout } from "@/components/predictorwin/layout";
export const Route = createFileRoute("/reset-password")({ component: ResetPassword });
function ResetPassword() {
  const [ready, setReady] = useState(false); const [error, setError] = useState(""); const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState(""); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false);
  useEffect(() => { if (!isSupabaseConfigured()) { setError("Supabase n’est pas configuré."); return; }
    let active = true; const auth = getSupabase().auth;
    const hash = new URLSearchParams(window.location.hash.slice(1)); const query = new URLSearchParams(window.location.search);
    const isRecovery = hash.get("type") === "recovery" || (query.get("type") === "recovery" && query.has("code"));
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => { if (active && event === "PASSWORD_RECOVERY" && session) setReady(true); });
    void auth.getSession().then(async ({ data, error }) => { const verified = data.session ? await auth.getUser() : null; if (!active) return; if (isRecovery && data.session && !error && verified?.data.user && !verified.error) setReady(true); else if (!isRecovery || error || !data.session) setError("Ce lien de récupération est absent, expiré ou ouvert dans un autre navigateur. Demandez un nouveau lien."); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  async function save(e: FormEvent) { e.preventDefault(); setError(""); if (password !== confirm) { setError("Les deux mots de passe doivent être identiques."); return; } if (!ready) return; setBusy(true); try { const { error } = await getSupabase().auth.updateUser({ password }); if (error) throw error; setDone(true); setReady(false); await getSupabase().auth.signOut(); } catch { setError("Le mot de passe n’a pas été modifié. Demandez un nouveau lien si nécessaire."); } finally { setBusy(false); } }
  return <Layout><main className="access-gate"><section className="auth-card direct-auth-form"><h1>Nouveau mot de passe</h1>{done ? <><p className="auth-success" role="status">Votre mot de passe a été modifié. Connectez-vous avec le nouveau.</p><Link to="/connexion" className="primary-button">Se connecter</Link></> : <>{error && <p className="form-error" role="alert">{error}</p>}{ready && <form onSubmit={save}><label htmlFor="reset-password">Nouveau mot de passe</label><input id="reset-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)}/><label htmlFor="reset-confirm">Confirmer le mot de passe</label><input id="reset-confirm" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e => setConfirm(e.target.value)}/><button disabled={busy} className="primary-button">{busy ? "Modification…" : "Enregistrer le mot de passe"}</button></form>}<Link to="/connexion" search={{ mode: "forgot" }} className="text-link">Demander un nouveau lien</Link></>}</section></main></Layout>;
}
