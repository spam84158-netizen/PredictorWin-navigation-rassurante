import { Link } from "@tanstack/react-router";
import { Menu, ShieldCheck, X, LogOut, UserRoundPlus, BookOpen } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Clock3 } from "lucide-react";
import { getOnboarding } from "@/lib/onboarding.functions";
import { getSupabase } from "@/integrations/supabase/direct-client";
import { useAccount } from "@/hooks/use-account";
import { Brand } from "./brand";
import { ThemeToggle } from "./theme-toggle";
import { SignInControl } from "./auth-controls";
import { SocialIcons } from "./logos";
import { isPredictorWinAdmin } from "@/lib/admin-access";
import { getActiveNotifications } from "@/lib/admin.functions";

export function Layout({ children, minimal = false }: { children: ReactNode; minimal?: boolean }) {
  const { user } = useAccount();
  const admin = isPredictorWinAdmin(user?.email);
  const query = useQueryClient();
  const readOnboarding = useServerFn(getOnboarding);
  const onboarding = useQuery({ queryKey: ["onboarding", user?.id], queryFn: () => readOnboarding(), enabled: Boolean(user), refetchInterval: 10000 });
  const readNotifications = useServerFn(getActiveNotifications);
  const notifications = useQuery({ queryKey: ["active-notifications", user?.id], queryFn: () => readNotifications(), enabled: Boolean(user), refetchInterval: 60000, retry: false });
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const close = () => setOpen(false);
  const initial = (user?.name ?? user?.email ?? "P").slice(0, 1).toUpperCase();
  const latestProof = onboarding.data?.proofs?.[0];
  const [remainingMs, setRemainingMs] = useState(30 * 60 * 1000);
  useEffect(() => {
    if (!latestProof || latestProof.status !== "pending") return;
    const deadline = new Date(latestProof.created_at).getTime() + 30 * 60 * 1000;
    const update = () => setRemainingMs(Math.max(0, deadline - Date.now()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [latestProof?.created_at, latestProof?.status]);
  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    const { error } = await getSupabase().auth.signOut();
    if (!error) {
      query.clear();
      window.location.assign("/");
    } else {
      setSigningOut(false);
    }
  }
  if (false && user && !admin && onboarding.isPending) {
    return (
      <main className="proof-wait-screen" aria-live="polite">
        <div className="proof-wait-card">
          <span className="proof-status-icon"><Clock3 size={30} /></span>
          <span className="section-kicker">SÉCURISATION DE VOTRE ESPACE</span>
          <h1>Vérification de votre dossier.</h1>
          <p>Nous vérifions si une preuve est en cours de traitement avant d’ouvrir votre espace.</p>
        </div>
      </main>
    );
  }
  if (false && user && !admin && latestProof?.status === "pending") {
    const totalSeconds = Math.ceil(remainingMs / 1000);
    const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return (
      <main className="proof-wait-screen" aria-live="polite">
        <div className="proof-wait-card">
          <span className="proof-status-icon"><Clock3 size={30} /></span>
          <span className="section-kicker">VÉRIFICATION DE VOTRE DOSSIER</span>
          <h1>Votre demande est en cours de traitement.</h1>
          <p>Votre preuve a été reçue. Vous serez informé dès que l’équipe aura terminé sa vérification.</p>
          <div className="proof-wait-countdown">
            <span>{hours}:{minutes}:{seconds}</span>
            <small>{remainingMs > 0 ? "Temps estimé de traitement" : "La vérification est toujours en cours"}</small>
          </div>
          <p className="proof-wait-note">Gardez cette page ouverte ou revenez plus tard. Votre accès sera rétabli après la décision de l’équipe.</p>
        </div>
      </main>
    );
  }
  return (
    <div className="site">
      <header className={minimal ? "site-header auth-header" : "site-header"}>
        <Brand />
        {!minimal && <nav className={open ? "main-nav is-open" : "main-nav"} aria-label="Navigation principale">
          <Link to="/jeux" onClick={close}>Catalogue des jeux</Link>
          <Link to="/analyses" onClick={close}>Centre d’analyse</Link>
          <Link to="/communaute" onClick={close}>Communauté officielle</Link>
          <Link to="/guide" onClick={close}><BookOpen size={16}/> Guide vidéo</Link>
          <Link to="/inscription" className="main-nav-registration" onClick={close}><UserRoundPlus size={16}/> Inscription</Link>
          {admin && <Link to="/admin" onClick={close}><ShieldCheck size={16}/> Administration</Link>}
          {user && <button className="main-nav-signout" type="button" disabled={signingOut} onClick={() => void signOut()}><LogOut size={16}/> <span>{signingOut ? "Déconnexion…" : "Se déconnecter"}</span></button>}
        </nav>}
        <div className="header-actions">
          <ThemeToggle />
          {!minimal && (user ? (
            <Link className="header-login is-user" to="/espace">
              {user.image ? <img src={user.image} alt="" /> : <span className="user-initial">{initial}</span>}
              Mon espace
            </Link>
          ) : <SignInControl />)}
          {!minimal && <button className="mobile-toggle" aria-label={open ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>}
        </div>
      </header>
      {user && notifications.data?.notifications?.length ? <section className="member-notifications" aria-label="Notifications PredictorWin">{notifications.data.notifications.map((item: { id: string; image_url: string | null; title: string; body: string; created_at: string }) => <article className="member-notification" key={item.id}>{item.image_url && <img src={item.image_url} alt="" loading="lazy" />}<div><span className="section-kicker">INFORMATION PREDICTORWIN</span><h2>{item.title}</h2><p>{item.body}</p><small>{new Date(item.created_at).toLocaleString("fr-FR")}</small></div></article>)}</section> : null}
      <div className="page-enter">{children}</div>
      <footer className="site-footer">
        <div><Brand /><p>Comprendre. Mesurer. Garder le contrôle.</p></div>
        <SocialIcons />
        <p className="footer-risk"><ShieldCheck size={18}/><span>18+ · Les jeux d’argent comportent des risques.<br/>Aucun gain ni résultat futur garanti.</span></p>
        <span>© 2026 PredictorWin</span>
      </footer>
    </div>
  );
}
