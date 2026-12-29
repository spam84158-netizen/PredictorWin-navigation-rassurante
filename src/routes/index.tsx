import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/predictorwin/brand";
import { ThemeToggle } from "@/components/predictorwin/theme-toggle";
import { GameReel } from "@/components/predictorwin/game-cards";
import { PlatformRibbon, SocialIcons } from "@/components/predictorwin/logos";
import { pageHead } from "@/lib/predictorwin";

export const Route = createFileRoute("/")({
  head: () => pageHead("PredictorWin — Une autre perspective", "Entrez dans l’univers PredictorWin. Découvrez vos jeux et retrouvez vos analyses dans votre espace personnel."),
  component: Home,
});

function Home() {
  return (
    <div className="welcome-page">
      <div className="welcome-light" aria-hidden="true" />
      <header className="welcome-header">
        <Brand />
        <div className="welcome-header-right"><span>UNE AUTRE PERSPECTIVE</span><ThemeToggle /></div>
      </header>
      <main>
        <section className="welcome-intro" aria-labelledby="welcome-title">
          <div className="welcome-kicker"><span className="live-dot" /> BIENVENUE DANS VOTRE UNIVERS</div>
          <h1 id="welcome-title"><span>Vos jeux.</span><br /><span>Un nouveau</span><br /><em>regard.</em></h1>
          <div className="welcome-phrases" aria-label="Comprendre le jeu. Explorer les possibilités. Garder le contrôle.">
            <span aria-hidden="true">Comprendre le jeu.</span>
            <span aria-hidden="true">Explorer les possibilités.</span>
            <span aria-hidden="true">Garder le contrôle.</span>
          </div>
          <p>Votre parcours commence ici.<br />Découvrez, analysez, prenez du recul.</p>
        </section>
        <PlatformRibbon />
        <section className="welcome-games" aria-label="Découvrez les jeux">
          <GameReel />
        </section>
        <section className="welcome-continue" aria-label="Entrer dans PredictorWin">
          <p>Une nouvelle perspective vous attend.</p>
          <Link to="/connexion" className="primary-button welcome-button">Continuer <ArrowRight size={20} /></Link>
          <span>Votre espace. Votre rythme. Votre perspective.</span>
        </section>
      </main>
      <footer className="welcome-footer">
        <SocialIcons />
        <p><ShieldCheck size={14} /> 18+ · Fixez une limite et jouez de façon responsable.</p>
        <small>PredictorWin est indépendant des plateformes présentées.</small>
      </footer>
    </div>
  );
}
