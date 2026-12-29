import { createFileRoute } from "@tanstack/react-router";
import { Layout } from "@/components/predictorwin/layout";
import { GameCards } from "@/components/predictorwin/game-cards";
import { Disclaimer } from "@/components/predictorwin/engine/parts";
import { pageHead } from "@/lib/predictorwin";

export const Route = createFileRoute("/jeux/")({
  head: () =>
    pageHead(
      "Les modules d’analyse par jeu",
      "Lucky Jet, Aviator, JetX, Spaceman, Mines, Towers, Instant Double et Gates of Olympus : un module d’analyse dédié à chaque jeu.",
    ),
  component: Games,
});

function Games() {
  return (
    <Layout>
      <main className="content-page">
        <div className="page-title">
          <div className="eyebrow">
            <span className="live-dot" />
            CENTRE D’ANALYSE
          </div>
          <h1>
Votre catalogue de jeux.
            <br />
            Chaque jeu a son moteur dédié.
          </h1>
          <p>
Les cartes restent consultables. Pour lancer un moteur, connectez-vous et faites valider votre parcours partenaire. Après approbation, le jeu choisi s’ouvre directement.
          </p>
        </div>
        <div className="games-list">
          <GameCards />
        </div>
        <Disclaimer />
      </main>
    </Layout>
  );
}
