import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";
import { useAccount } from "@/hooks/use-account";
import { AccountControls } from "@/components/predictorwin/auth-controls";
import { SupabaseAuthForm } from "@/components/predictorwin/supabase-auth-form";
import { safeReturnTo } from "@/lib/auth-navigation";
import { Layout } from "@/components/predictorwin/layout";
import { pageHead } from "@/lib/predictorwin";
import { isPredictorWinAdmin } from "@/lib/admin-access";

export const Route = createFileRoute("/connexion")({
  validateSearch: (s: Record<string, unknown>): { mode?: "signin" | "signup" | "forgot"; returnTo?: string } => ({
    ...(["signin", "signup", "forgot"].includes(String(s["mode"])) ? { mode: s["mode"] as "signin" | "signup" | "forgot" } : {}),
    ...(typeof s["returnTo"] === "string" ? { returnTo: safeReturnTo(s["returnTo"]) } : {}),
  }),
  head: () => pageHead("Connexion", "Connectez-vous à votre espace PredictorWin avec Google ou votre adresse e-mail."),
  component: Connexion,
});

function Connexion() {
  const { mode, returnTo } = Route.useSearch();
  const { user } = useAccount();
  return (
    <Layout minimal>
      <main className="auth-page auth-page-modern">
        <aside className="auth-story" aria-label="Bienvenue sur PredictorWin">
          <Link to="/" className="text-link auth-back">
            <ArrowLeft size={16} /> Retour à l’accueil
          </Link>
          <div className="auth-story-content">
            <span className="eyebrow">VOTRE ESPACE · VOTRE PERSPECTIVE</span>
            <h2>Un regard plus clair.<br /><span>Un espace à vous.</span></h2>
            <p>Retrouvez vos analyses et poursuivez votre parcours, à votre rythme.</p>
            <div className="auth-art" aria-hidden="true">
              <div className="auth-art-orbit" /><div className="auth-art-orbit is-inner" />
              <div className="auth-art-center">P<span>W</span></div>
              <span className="auth-art-label label-top">COMPRENDRE</span>
              <span className="auth-art-label label-bottom">GARDER LE CONTRÔLE</span>
              <i className="auth-art-dot" /><i className="auth-art-dot is-second" />
            </div>
          </div>
          <div className="hero-assurance"><ShieldCheck size={16} />Vos identifiants partenaires ne sont jamais demandés.</div>
        </aside>
        <div className="auth-form-side">
          <div className="auth-card">
            <div className="auth-card-top">
              <span className="small-logo">
                <LockKeyhole size={19} />
              </span>
              <span>Votre espace personnel</span>
            </div>
            {user ? (
              <>
                <h2>Vous êtes connecté.</h2>
                <p className="auth-description">{user.name ?? user.email ?? "Votre compte PredictorWin"}</p>
                <Link className="primary-button auth-submit" to={isPredictorWinAdmin(user.email) ? "/admin" : "/plateformes"}>
                  {isPredictorWinAdmin(user.email) ? "Ouvrir l’administration" : "Choisir mon application"} <ArrowRight size={17} />
                </Link>
                <AccountControls />
              </>
            ) : (
              <SupabaseAuthForm key={mode ?? "signin"} initialMode={mode ?? "signin"} returnTo={returnTo} />
            )}
            <div className="secure-note">
              <LockKeyhole size={12} />
              Connexion sécurisée. Vos identifiants partenaires ne sont jamais demandés.
            </div>
          </div>
        </div>
      </main>
    </Layout>
  );
}
