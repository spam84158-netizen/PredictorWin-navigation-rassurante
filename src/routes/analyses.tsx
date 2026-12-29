import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, ArrowUpRight, ShieldCheck } from "lucide-react";
import { useAccount } from "@/hooks/use-account";
import { GameVisual } from "@/components/predictorwin/game-visuals";
import { Layout } from "@/components/predictorwin/layout";
import { GAMES } from "@/lib/engine/games";
import { getGameAccess } from "@/lib/onboarding.functions";
import { isPredictorWinAdmin } from "@/lib/admin-access";
import { pageHead } from "@/lib/predictorwin";

export const Route = createFileRoute("/analyses")({
  head: () =>
    pageHead(
      "Analyse",
      "Choisissez un jeu pour lancer son moteur d’analyse et consulter son résultat.",
    ),
  component: Analyses,
});

function Analyses() {
  const { user } = useAccount();
  const isAdmin = isPredictorWinAdmin(user?.email);
  const accessFn = useServerFn(getGameAccess);
  const access = useQuery({
    queryKey: ["game-access", user?.id],
    queryFn: () => accessFn({ data: { game: "lucky-jet" } }),
    enabled: !!user && !isAdmin,
  });
  const approved = isAdmin || access.data?.status === "approved";

  return (
    <Layout>
      <main className="engine-page">
        <div className="page-title">
          <div className="eyebrow">
            <span className="live-dot" />
            ANALYSE · 8 MOTEURS DE JEU
          </div>
          <h1>
            Choisissez votre jeu.
            <br />
            Lancez votre analyse.
          </h1>
          <p>Chaque module affiche uniquement ses paramètres, son calcul et son résultat. Les cours sont dans Formation ; vos analyses enregistrées restent dans Mon espace.</p>
        </div>

        {user && !isAdmin && access.isPending && (
          <section className="prediction-config" role="status">
            <span className="section-kicker">VÉRIFICATION DE L’ACCÈS</span>
            <h2>Vérification de votre inscription…</h2>
            <p>Le catalogue reste visible pendant la vérification de vos droits.</p>
          </section>
        )}

        {user && !isAdmin && access.isError && (
          <section className="prediction-config" role="alert">
            <span className="section-kicker">ACCÈS INDISPONIBLE</span>
            <h2>Votre statut ne peut pas être chargé.</h2>
            <p>Réessayez dans un instant ou ouvrez votre espace d’inscription.</p>
            <button className="primary-button" type="button" onClick={() => void access.refetch()}>
              Réessayer
            </button>
          </section>
        )}

        {user && !isAdmin && !access.isPending && !access.isError && !approved && (
          <section className="prediction-config">
            <span className="section-kicker">ACCÈS PROTÉGÉ</span>
            <h2>Votre espace d’analyse attend la validation.</h2>
            <p>Terminez le parcours d’inscription pour débloquer les moteurs.</p>
            <Link className="primary-button" to="/inscription">
              Ouvrir mon inscription <ArrowUpRight size={16} />
            </Link>
          </section>
        )}

        <section className="analysis-game-picker" aria-label="Choisir un jeu à analyser">
          {GAMES.map((game) => (
            <Link
              key={game.id}
              to="/jeux/$gameId"
              params={{ gameId: game.id }}
              className="analysis-game-link"
            >
              <GameVisual id={game.id} name={game.name} />
              <span>
                <strong>{game.name}</strong>
                <small>{user && !approved ? "Aperçu du module" : "Ouvrir l’analyse"}</small>
              </span>
              <ArrowUpRight size={18} />
            </Link>
          ))}
        </section>

        <div className="section-heading" style={{ marginTop: 24 }}>
          <div>
            <span className="section-kicker">SÉPARATION DES ESPACES</span>
            <p>Les résultats enregistrés se retrouvent dans Mon espace. Les explications et les leçons sont dans Formation.</p>
          </div>
          <Link className="text-link" to="/espace">
            Mon espace <ArrowUpRight size={15} />
          </Link>
        </div>
        <div className="section-heading">
          <div>
            <Activity size={16} />
            <span>Un résultat n’est publié qu’après calcul et confirmation de son enregistrement.</span>
          </div>
        </div>
      </main>
    </Layout>
  );
}
