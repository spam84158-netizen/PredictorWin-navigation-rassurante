import { Link } from "@tanstack/react-router";
import { Menu, ShieldCheck, X, MoreVertical, LogOut, ClipboardList, Ticket, BookOpen } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getSupabase } from "@/integrations/supabase/direct-client";
import { useAccount } from "@/hooks/use-account";
import { isPredictorWinAdmin } from "@/lib/admin-access";
import { Brand } from "./brand";
import { ThemeToggle } from "./theme-toggle";
import { SignInControl } from "./auth-controls";
import { SocialIcons } from "./logos";

export function Layout({ children, minimal = false }: { children: ReactNode; minimal?: boolean }) {
  const { user } = useAccount();
  const query = useQueryClient();
  const [open, setOpen] = useState(false);
  const [accountMenu, setAccountMenu] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const close = () => { setOpen(false); setAccountMenu(false); };
  const initial = (user?.name ?? user?.email ?? "P").slice(0, 1).toUpperCase();
  const admin = isPredictorWinAdmin(user?.email);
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
    <div className="site">
      <header className={minimal ? "site-header auth-header" : "site-header"}>
        <Brand />
        {!minimal && <nav className={open ? "main-nav is-open" : "main-nav"} aria-label="Navigation principale">
          <Link to="/jeux" onClick={close}>Catalogue des jeux</Link>
          <Link to="/analyses" onClick={close}>Centre d’analyse</Link>
          <Link to="/inscription" onClick={close}>Espace partenaire</Link>
          <Link to="/communaute" onClick={close}>Communauté officielle</Link>
          <Link to="/formation" onClick={close}>Guides & conseils</Link>
        </nav>}
        <div className="header-actions">
          <ThemeToggle />
          {!minimal && (user ? (
            <>
              <Link className="header-login is-user" to="/espace">
                {user.image ? <img src={user.image} alt="" /> : <span className="user-initial">{initial}</span>}
                Mon espace
              </Link>
              <div className="account-menu-wrap">
                <button type="button" className="account-menu-trigger" aria-label="Ouvrir les options du compte" aria-expanded={accountMenu} onClick={() => setAccountMenu((value) => !value)}>
                  <MoreVertical size={21}/>
                </button>
                {accountMenu && <div className="account-menu-panel">
                  <Link to="/inscription" onClick={close}><Ticket size={16}/> Liens et codes promo</Link>
                  <Link to="/formation" onClick={close}><BookOpen size={16}/> Guide de démarrage</Link>
                  {admin && <Link to="/admin" onClick={close}><ClipboardList size={16}/> Administration</Link>}
                  <button type="button" disabled={signingOut} onClick={() => void signOut()}><LogOut size={16}/> {signingOut ? "Déconnexion…" : "Se déconnecter"}</button>
                </div>}
              </div>
            </>
          ) : <SignInControl />)}
          {!minimal && <button className="mobile-toggle" aria-label={open ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>}
        </div>
      </header>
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
