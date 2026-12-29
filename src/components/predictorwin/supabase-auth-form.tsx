import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Mail } from "lucide-react";
import { getSupabase, isSupabaseConfigured } from "@/integrations/supabase/direct-client";
import { safeReturnTo } from "@/lib/auth-navigation";
import { isPredictorWinAdmin } from "@/lib/admin-access";

const GOOGLE_CLIENT_ID = "470058411942-b0pbam1lfllehnd40aacp8nckvvrlvs7.apps.googleusercontent.com";

declare global {
  interface Window {
    google?: { accounts?: { id?: {
      initialize: (options: { client_id: string; callback: (response: { credential?: string }) => void }) => void;
      renderButton: (element: HTMLElement, options: Record<string, string | number | boolean>) => void;
    } } };
  }
}

export type AuthMode = "signin" | "signup" | "forgot";

export function SupabaseAuthForm({ initialMode = "signin", returnTo }: { initialMode?: AuthMode; returnTo?: string | undefined }) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const configured = isSupabaseConfigured();

  function change(next: AuthMode) {
    setMode(next); setError(""); setMessage(""); setPassword("");
  }
  function destination(address: string) {
    return isPredictorWinAdmin(address) ? "/admin" : safeReturnTo(returnTo);
  }

  useEffect(() => {
    if (mode === "forgot" || !configured || !googleButtonRef.current) return;
    let cancelled = false;
    const renderGoogleButton = () => {
      const googleId = window.google?.accounts?.id;
      const target = googleButtonRef.current;
      if (!googleId || !target || cancelled) return;
      googleId.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          if (!response.credential) { setError("Google n’a pas fourni de jeton de connexion. Réessayez."); return; }
          setBusy(true); setError("");
          try {
            const { data, error: authError } = await getSupabase().auth.signInWithIdToken({ provider: "google", token: response.credential });
            if (authError) throw authError;
            const referralCode = new URLSearchParams(window.location.search).get("ref")?.trim();
            if (referralCode) await (getSupabase() as any).rpc("predictorwin_claim_referral_code", { p_code: referralCode.toUpperCase() });
            window.location.assign(destination(data.user?.email ?? ""));
          } catch {
            setError("Connexion Google impossible. Vérifiez la configuration du fournisseur Google dans Supabase.");
            setBusy(false);
          }
        },
      });
      target.replaceChildren();
      googleId.renderButton(target, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "rectangular", width: 320, logo_alignment: "left" });
    };
    if (window.google?.accounts?.id) renderGoogleButton();
    else {
      const existing = document.querySelector<HTMLScriptElement>('script[data-predictorwin-google-identity="true"]');
      const script = existing ?? document.createElement("script");
      const onLoad = () => renderGoogleButton();
      script.addEventListener("load", onLoad);
      if (!existing) { script.src = "https://accounts.google.com/gsi/client"; script.async = true; script.defer = true; script.dataset["predictorwinGoogleIdentity"] = "true"; document.head.appendChild(script); }
      return () => { cancelled = true; script.removeEventListener("load", onLoad); };
    }
    return () => { cancelled = true; };
  }, [mode, configured, returnTo]);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const auth = getSupabase().auth;
      const address = email.trim();
      if (mode === "forgot") {
        const { error } = await auth.resetPasswordForEmail(address, { redirectTo: window.location.origin + "/reset-password?type=recovery" });
        if (error) throw error;
        setMessage("Si un compte existe pour cette adresse, vous recevrez un lien pour choisir un nouveau mot de passe.");
      } else if (mode === "signup") {
        const referralCode = new URLSearchParams(window.location.search).get("ref")?.trim();
        const { error } = await auth.signUp({ email: address, password, options: { emailRedirectTo: window.location.origin + "/auth/callback", data: referralCode ? { referral_code: referralCode.toUpperCase() } : {} } });
        if (error) throw error;
        setMessage("Consultez votre boîte e-mail pour confirmer votre compte, puis connectez-vous.");
      } else {
        const { data, error } = await auth.signInWithPassword({ email: address, password });
        if (error) throw error;
        window.location.assign(destination(data.user?.email ?? address));
      }
    } catch {
      setError(mode === "signin" ? "Connexion impossible. Vérifiez votre e-mail, votre mot de passe et la confirmation de votre compte." : "La demande n’a pas abouti. Vérifiez votre connexion et réessayez.");
    } finally { setBusy(false); }
  }

  return <div className="direct-auth-form">
    <div className="auth-mode-switch" aria-label="Choisir votre accès">
      <button type="button" disabled={busy} aria-pressed={mode === "signin"} onClick={() => change("signin")}>Connexion</button>
      <button type="button" disabled={busy} aria-pressed={mode === "signup"} onClick={() => change("signup")}>Créer un compte</button>
    </div>
    <h1 className="auth-title">{mode === "signup" ? "Votre histoire commence ici." : mode === "forgot" ? "Retrouvez votre accès." : "Content de vous revoir."}</h1>
    <p className="auth-description">{mode === "forgot" ? "Recevez un lien personnel pour choisir un nouveau mot de passe." : "Connectez-vous pour retrouver votre parcours et vos analyses."}</p>
    {!configured && <div className="notice" role="status">Connexion non configurée : ajoutez les clés publiques de votre projet Supabase avant de vous connecter.</div>}
    <form onSubmit={submit}>
      <label htmlFor="auth-email">Adresse e-mail</label>
      <div className="auth-input-wrap"><Mail size={17}/><input id="auth-email" name="email" type="email" autoComplete="email" required value={email} disabled={busy} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com"/></div>
      {mode !== "forgot" && <>
        <label htmlFor="auth-password">Mot de passe</label>
        <div className="auth-input-wrap"><input id="auth-password" name="password" type={show ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={mode === "signup" ? 8 : 1} required value={password} disabled={busy} onChange={e => setPassword(e.target.value)}/><button type="button" aria-pressed={show} aria-controls="auth-password" aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setShow(!show)}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div>
        {mode === "signup" && <small>Au moins 8 caractères. Ne réutilisez pas votre mot de passe 1win.</small>}
      </>}
      {mode === "signin" && <button className="text-link forgot-link" type="button" disabled={busy} onClick={() => change("forgot")}>Mot de passe oublié ?</button>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="auth-success" role="status">{message}</p>}
      <button className="primary-button auth-submit" disabled={busy || !configured} type="submit">{busy ? "Veuillez patienter…" : mode === "signup" ? "Créer mon compte" : mode === "forgot" ? "Envoyer le lien" : "Se connecter"}<ArrowRight size={17}/></button>
    </form>
    {mode !== "forgot" && <><div className="auth-divider"><span>ou</span></div><div ref={googleButtonRef} className="google-signin" aria-label="Continuer avec Google"/></>}
    <div className="auth-switch">{mode === "signin" ? "Nouveau ici ? " : "Déjà un compte ? "}<button type="button" className="text-link" disabled={busy} onClick={() => change(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? "Créer un compte" : "Se connecter"}</button></div>
  </div>;
}
