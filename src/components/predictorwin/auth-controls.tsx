import { Link, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, LogOut } from "lucide-react";
import { useState, type ReactNode } from "react";
import { getSupabase } from "@/integrations/supabase/direct-client";
export function SignInControl({ className = "header-login", children, callbackURL = "/plateformes" }: { className?: string; children?: ReactNode; callbackURL?: string }) {
  return <Link to="/connexion" search={{ returnTo: callbackURL }} className={className}>{children ?? <>Se connecter <ArrowUpRight size={15}/></>}</Link>;
}
export function SignUpControl({ className = "secondary-button", children, callbackURL = "/plateformes" }: { className?: string; children?: ReactNode; callbackURL?: string }) {
  return <Link to="/connexion" search={{ mode: "signup", returnTo: callbackURL }} className={className}>{children ?? "Créer un compte"}</Link>;
}
export function AccountControls() {
  const router = useRouter(); const query = useQueryClient(); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  return <div className="account-controls"><Link to="/connexion" search={{ mode: "forgot" }} className="secondary-button">Modifier mon mot de passe</Link><button type="button" className="secondary-button" disabled={busy} onClick={async () => { setBusy(true); try { const { error } = await getSupabase().auth.signOut(); if (error) throw error; query.clear(); await router.navigate({ to: "/" }); } catch { setError("La déconnexion n’a pas abouti. Réessayez."); } finally { setBusy(false); } }}><LogOut size={16}/> Se déconnecter</button>{error && <p role="alert">{error}</p>}</div>;
}
