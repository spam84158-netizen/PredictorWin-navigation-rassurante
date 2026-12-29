import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Mail } from "lucide-react";
import { getSupabase, isSupabaseConfigured } from "@/integrations/supabase/direct-client";
import { safeReturnTo } from "@/lib/auth-navigation";
export type AuthMode = "signin" | "signup" | "forgot";
export function SupabaseAuthForm({ initialMode = "signin", returnTo }: { initialMode?: AuthMode; returnTo?: string | undefined }) {
  const [mode, setMode] = useState<AuthMode>(initialMode); const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [show, setShow] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [message, setMessage] = useState("");
  const configured = isSupabaseConfigured();
  function change(next: AuthMode) { setMode(next); setError(""); setMessage(""); setPassword(""); }
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const auth = getSupabase().auth; const address = email.trim();
      if (mode === "forgot") {
        const { error } = await auth.resetPasswordForEmail(address, { redirectTo: window.location.origin + "/reset-password?type=recovery" });
        if (error) throw error;
        setMessage("Si un compte existe pour cette adresse, vous recevrez un lien pour choisir un nouveau mot de passe.");
      } else if (mode === "signup") {
        const { error } = await auth.signUp({ email: address, password, options: { emailRedirectTo: window.location.origin + "/auth/callback" } });
        if (error) throw error;
        setMessage("Consultez votre boîte e-mail pour confirmer votre compte, puis connectez-vous. Aucun accès n’est ouvert avant confirmation.");
      } else {
        const { error } = await auth.signInWithPassword({ email: address, password }); if (error) throw error;
        window.location.assign(safeReturnTo(returnTo));
      }
    } catch { setError(mode === "signin" ? "Connexion impossible. Vérifiez votre e-mail, votre mot de passe et la confirmation de votre compte." : "La demande n’a pas abouti. Vérifiez votre connexion et réessayez."); }
    finally { setBusy(false); }
  }
  return <div className="direct-auth-form">
    <div className="auth-mode-switch" aria-label="Choisir votre accès"><button type="button" disabled={busy} aria-pressed={mode === "signin"} onClick={() => change("signin")}>Connexion</button><button type="button" disabled={busy} aria-pressed={mode === "signup"} onClick={() => change("signup")}>Créer un compte</button></div>
    <h1 className="auth-title">{mode === "signup" ? "Votre histoire commence ici." : mode === "forgot" ? "Retrouvez votre accès." : "Content de vous revoir."}</h1>
    <p className="auth-description">{mode === "forgot" ? "Recevez un lien personnel pour choisir un nouveau mot de passe." : "Connectez-vous pour retrouver votre parcours et vos analyses."}</p>
    {!configured && <div className="notice" role="status">Connexion non configurée : ajoutez les clés publiques de votre projet Supabase avant de vous connecter.</div>}
    <form onSubmit={submit}>
      <label htmlFor="auth-email">Adresse e-mail</label><div className="auth-input-wrap"><Mail size={17}/><input id="auth-email" name="email" type="email" autoComplete="email" required value={email} disabled={busy} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com"/></div>
      {mode !== "forgot" && <><label htmlFor="auth-password">Mot de passe</label><div className="auth-input-wrap"><input id="auth-password" name="password" type={show ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={mode === "signup" ? 8 : 1} required value={password} disabled={busy} onChange={e => setPassword(e.target.value)}/><button type="button" aria-pressed={show} aria-controls="auth-password" aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setShow(!show)}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div>{mode === "signup" && <small>Au moins 8 caractères. Ne réutilisez pas votre mot de passe 1win.</small>}</>}
      {mode === "signin" && <button className="text-link forgot-link" type="button" disabled={busy} onClick={() => change("forgot")}>Mot de passe oublié ?</button>}
      {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="auth-success" role="status">{message}</p>}
      <button className="primary-button auth-submit" disabled={busy || !configured} type="submit">{busy ? "Veuillez patienter…" : mode === "signup" ? "Créer mon compte" : mode === "forgot" ? "Envoyer le lien" : "Se connecter"}<ArrowRight size={17}/></button>
    </form>
    {mode !== "forgot" && <><div className="auth-divider"><span>ou</span></div><button className="google-signin" type="button" disabled={busy || !configured} onClick={async () => { setBusy(true); setError(""); try { const { error } = await getSupabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + "/auth/callback?returnTo=" + encodeURIComponent(safeReturnTo(returnTo)) } }); if (error) throw error; } catch { setError("Google n’est pas disponible. Vérifiez son activation dans Supabase Auth ou utilisez votre e-mail."); setBusy(false); } }}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Continuer avec Google</button></>}
    <div className="auth-switch">{mode === "signin" ? "Nouveau ici ? " : "Déjà un compte ? "}<button type="button" className="text-link" disabled={busy} onClick={() => change(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? "Créer un compte" : "Se connecter"}</button></div>

  </div>;
}
