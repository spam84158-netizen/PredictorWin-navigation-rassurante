import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LockKeyhole } from "lucide-react";
import { useAccount } from "@/hooks/use-account";
import { SignInControl } from "@/components/predictorwin/auth-controls";
import { Layout } from "@/components/predictorwin/layout";
import { CrashModule } from "@/components/predictorwin/engine/crash-module";
import { GridModule } from "@/components/predictorwin/engine/grid-module";
import { TowersModule } from "@/components/predictorwin/engine/towers-module";
import { MinesModule } from "@/components/predictorwin/engine/mines-module";
import { JournalModule } from "@/components/predictorwin/engine/journal-module";
import { getGame } from "@/lib/engine/games";
import { pageHead } from "@/lib/predictorwin";
import { isPredictorWinAdmin } from "@/lib/admin-access";
import { getGameAccess } from "@/lib/onboarding.functions";

export const Route = createFileRoute("/jeux/$gameId")({
  loader: ({ params }) => {
    const game = getGame(params.gameId);
    if (!game) throw notFound();
    return { game };
  },
  head: ({ loaderData }) =>
    loaderData
      ? pageHead(`${loaderData.game.name} · module d’analyse`, `${loaderData.game.name} : ${loaderData.game.tagline}`)
      : { meta: [{ title: "Jeu introuvable | PredictorWin" }, { name: "robots", content: "noindex" }] },
  component: GamePage,
  notFoundComponent: () => (
    <Layout>
      <main className="content-page">
        <div className="page-title">
          <h1>Ce jeu n’existe pas.</h1>
          <p>Le module demandé est introuvable. Retrouvez tous les jeux disponibles dans le centre d’analyse.</p>
        </div>
        <Link className="primary-button" to="/jeux" style={{ marginTop: 24 }}>
          Voir tous les jeux
        </Link>
      </main>
    </Layout>
  ),
  errorComponent: () => (
    <Layout>
      <main className="content-page">
        <div className="page-title">
          <h1>Le module ne s’est pas chargé.</h1>
          <p>Rechargez la page ou revenez à la liste des jeux.</p>
        </div>
        <Link className="primary-button" to="/jeux" style={{ marginTop: 24 }}>
          Voir tous les jeux
        </Link>
      </main>
    </Layout>
  ),
});

function GamePage() {
  const { game } = Route.useLoaderData();
  const { user, loading: accountLoading } = useAccount();
  const isAdmin = isPredictorWinAdmin(user?.email);
  const accessFn = useServerFn(getGameAccess);
  const access = useQuery({
    queryKey: ["game-access", user?.id, game.id],
    queryFn: () => accessFn({ data: { game: game.id } }),
    enabled: !!user && !isAdmin,
    retry: 1,
  });
  const approved = isAdmin || access.data?.status === "approved";

  if (accountLoading || (user && !isAdmin && access.isPending)) {
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon"><LockKeyhole /></span><h1>Vérification sécurisée</h1><p>Nous vérifions votre adresse e-mail et votre autorisation pour {game.name}.</p></div></main></Layout>;
  }

  if (!user) {
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon"><LockKeyhole /></span><span className="section-kicker">ACCÈS PERSONNEL</span><h1>Connectez-vous pour continuer.</h1><p>Votre jeu est conservé. Après connexion, vous reviendrez directement sur le moteur {game.name}.</p><SignInControl className="primary-button" callbackURL={`/jeux/${game.id}`}>Se connecter <LockKeyhole size={16} /></SignInControl><Link className="secondary-button" to="/connexion" search={{ returnTo: `/jeux/${game.id}` }}>Créer mon compte</Link></div></main></Layout>;
  }

  if (!approved) {
    const message = access.error instanceof Error
      ? access.error.message
      : "Votre compte n’a pas encore reçu l’autorisation d’utiliser ce module.";
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon"><LockKeyhole /></span><span className="section-kicker">ACCÈS REFUSÉ</span><h1>Ce module est verrouillé.</h1><p>{message}</p><Link className="primary-button" to="/inscription">Voir mon statut de validation</Link><button className="secondary-button" type="button" onClick={() => void access.refetch()}>Vérifier à nouveau</button></div></main></Layout>;
  }

  return (
    <Layout>
      {game.family === "crash" ? (
        <CrashModule key={game.id} game={game} />
      ) : game.family === "mines" ? (
        <MinesModule key={game.id} game={game} />
      ) : game.family === "towers" ? (
        <TowersModule key={game.id} game={game} />
      ) : game.family === "journal" ? (
        <JournalModule key={game.id} game={game} />
      ) : (
        <GridModule key={game.id} game={game} />
      )}
    </Layout>
  );
}
