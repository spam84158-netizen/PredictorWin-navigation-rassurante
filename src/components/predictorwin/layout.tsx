import { Link } from "@tanstack/react-router";
import { Menu, ShieldCheck, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useAccount } from "@/hooks/use-account";
import { Brand } from "./brand";
import { ThemeToggle } from "./theme-toggle";
import { SignInControl } from "./auth-controls";
import { SocialIcons } from "./logos";

export function Layout({ children, minimal = false }: { children: ReactNode; minimal?: boolean }) {
  const { user } = useAccount();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const initial = (user?.name ?? user?.email ?? "P").slice(0, 1).toUpperCase();
  return (
    <div className="site">
      <header className={minimal ? "site-header auth-header" : "site-header"}>
        <Brand />
        {!minimal && <nav className={open ? "main-nav is-open" : "main-nav"} aria-label="Navigation principale">
          <Link to="/jeux" onClick={close}>
            Catalogue des jeux
          </Link>
          <Link to="/analyses" onClick={close}>
            Centre d’analyse
          </Link>
          <Link to="/inscription" onClick={close}>
            Espace partenaire
          </Link>
          <Link to="/communaute" onClick={close}>
            Communauté officielle
          </Link>
          <Link to="/formation" onClick={close}>
            Guides & conseils
          </Link>
        </nav>}
        <div className="header-actions">
          <ThemeToggle />
          {!minimal && (user ? (
            <Link className="header-login is-user" to="/espace">
              {user.image ? <img src={user.image} alt="" /> : <span className="user-initial">{initial}</span>}
              Mon espace
            </Link>
          ) : (
            <SignInControl />
          ))}
          {!minimal && <button
            className="mobile-toggle"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>}
        </div>
      </header>
      <div className="page-enter">{children}</div>
      <footer className="site-footer">
        <div>
          <Brand />
          <p>Comprendre. Mesurer. Garder le contrôle.</p>
        </div>
        <SocialIcons />
        <p className="footer-risk">
          <ShieldCheck size={18} />
          <span>
            18+ · Les jeux d’argent comportent des risques.
            <br />
            Aucun gain ni résultat futur garanti.
          </span>
        </p>
        <span>© 2026 PredictorWin</span>
      </footer>
    </div>
  );
}
