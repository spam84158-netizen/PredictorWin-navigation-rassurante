import { Link } from "@tanstack/react-router";
import { ArrowLeft, MoreVertical, Clock3, Users, Ticket, ClipboardList } from "lucide-react";
import { ShieldCheck, LogOut, UserRoundPlus, BookOpen, BrainCircuit, GraduationCap } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TimezoneProvider, useTimezone } from "./timezone-provider";
import { formatDateTimeInZone } from "@/lib/timezone";
import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getSupabase } from "@/integrations/supabase/direct-client";
import { useAccount } from "@/hooks/use-account";
import { Brand } from "./brand";
import { ThemeToggle } from "./theme-toggle";
import { SignInControl } from "./auth-controls";
import { SocialIcons } from "./logos";
import { isPredictorWinAdmin } from "@/lib/admin-access";
import { getActiveNotifications } from "@/lib/admin.functions";

function MemberNotifications({ items }: { items: { id: string; image_url: string | null; title: string; body: string; created_at: string }[] }) {
  const { timeZone } = useTimezone();
  return <section className="member-notifications" aria-label="Notifications PredictorWin">{items.map((item) => <article className="member-notification" key={item.id}>{item.image_url && <img src={item.image_url} alt="" loading="lazy" />}<div><span className="section-kicker">INFORMATION PREDICTORWIN</span><h2>{item.title}</h2><p>{item.body}</p><small>{formatDateTimeInZone(item.created_at, timeZone)}</small></div></article>)}</section>;
}

export function Layout({ children, minimal = false }: { children: ReactNode; minimal?: boolean }) {
  const { user } = useAccount();
  const admin = isPredictorWinAdmin(user?.email);
  const query = useQueryClient();
  const readNotifications = useServerFn(getActiveNotifications);
  const notifications = useQuery({ queryKey: ["active-notifications", user?.id], queryFn: () => readNotifications(), enabled: Boolean(user), refetchInterval: 60000, retry: false });
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const close = () => setOpen(false);
  const initial = (user?.name ?? user?.email ?? "P").slice(0, 1).toUpperCase();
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
  return (
    <TimezoneProvider userId={user?.id ?? null}>
    <div className="site">
      <header className={minimal ? "site-header auth-header" : "site-header"}>
        <Brand />
        {!minimal && <nav className={open ? "main-nav is-open" : "main-nav"} aria-label="Navigation principale">
          <Link to="/jeux" onClick={close}>Catalogue des jeux</Link>
          <Link to="/analyses" onClick={close}>Analyse</Link>
          <Link to="/espace" onClick={close}><Users size={16}/> Espace partenaire</Link>
          <Link to="/communaute" onClick={close}>Communauté officielle</Link>
          <Link to="/guide" onClick={close}><BookOpen size={16}/> Guide vidéo</Link>
          {user && <Link to="/espace-ia" onClick={close}><BrainCircuit size={16}/> Espace IA</Link>}
          {user && <Link to="/formation" onClick={close}><GraduationCap size={16}/> Formation</Link>}
          {!user && <Link to="/inscription" className="main-nav-registration" onClick={close}><UserRoundPlus size={16}/> Inscription</Link>}
        </nav>}
        <div className="header-actions">
          {!minimal && (user ? (
            <Link className="header-login is-user" to={admin ? "/admin" : "/espace"}>
              {user.image ? <img src={user.image} alt="" /> : <span className="user-initial">{initial}</span>}
              {admin ? "Administration" : "Mon espace"}
            </Link>
          ) : <SignInControl />)}
          {!minimal && <DropdownMenu>
            <DropdownMenuTrigger asChild><button type="button" className="header-more-button" aria-label="Ouvrir le menu principal" aria-haspopup="menu" title="Menu" style={{ width: 44, height: 44, minWidth: 44, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><MoreVertical size={22}/></button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="predictor-header-menu">
              <div className="header-menu-preferences"><span>Apparence</span><ThemeToggle /></div>
              <DropdownMenuItem className="header-menu-mobile-item" onSelect={() => window.location.assign("/jeux")}>Catalogue des jeux</DropdownMenuItem>
              <DropdownMenuItem className="header-menu-mobile-item" onSelect={() => window.location.assign("/analyses")}>Analyse</DropdownMenuItem>
              <DropdownMenuItem className="header-menu-mobile-item" onSelect={() => window.location.assign("/espace")}>Espace partenaire</DropdownMenuItem>
              <DropdownMenuItem className="header-menu-mobile-item" onSelect={() => window.location.assign("/communaute")}>Communauté officielle</DropdownMenuItem>
              <DropdownMenuItem className="header-menu-mobile-item" onSelect={() => window.location.assign("/guide")}>Guides et conseils</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => window.location.assign("/heure")}><Clock3 size={16}/> Heure et localisation</DropdownMenuItem>
              {user && <DropdownMenuItem onSelect={() => window.location.assign("/espace-ia")}><BrainCircuit size={16}/> Espace IA</DropdownMenuItem>}
              {user && <DropdownMenuItem onSelect={() => window.location.assign("/formation")}><GraduationCap size={16}/> Formation</DropdownMenuItem>}
              {admin && <DropdownMenuItem onSelect={() => window.location.assign("/admin")}><ClipboardList size={16}/> Administration</DropdownMenuItem>}
              {user && <DropdownMenuItem disabled={signingOut} onSelect={() => void signOut()}><LogOut size={16}/> {signingOut ? "Déconnexion…" : "Se déconnecter"}</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>}
        </div>
      </header>
      {user && notifications.data?.notifications?.length ? <MemberNotifications items={notifications.data.notifications} /> : null}
      {!minimal && typeof window !== "undefined" && window.location.pathname !== "/" && <div className="pw-global-back-wrap"><button type="button" className="pw-global-back" onClick={() => { if (window.history.length > 1) window.history.back(); else window.location.assign("/jeux"); }}><ArrowLeft size={18} aria-hidden="true" /><span>Retour</span></button></div>}
      <div className="page-enter">{children}</div>
      <footer className="site-footer">
        <div><Brand /><p>Comprendre. Mesurer. Garder le contrôle.</p></div>
        <SocialIcons />
        <p className="footer-risk"><ShieldCheck size={18}/><span>18+ · Les jeux d’argent comportent des risques.<br/>Aucun gain ni résultat futur garanti.</span></p>
        <span>© 2026 PredictorWin</span>
      </footer>
    </div>
    </TimezoneProvider>
  );
}
