import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LockKeyhole, ShieldCheck, Clock3, AlertCircle } from "lucide-react";
import { useAccount } from "@/hooks/use-account";
import { getGameAccess } from "@/lib/onboarding.functions";
import { SignInControl } from "@/components/predictorwin/auth-controls";
import { Layout } from "@/components/predictorwin/layout";
import { CrashModule } from "@/components/predictorwin/engine/crash-module";
import { GridModule } from "@/components/predictorwin/engine/grid-module";
import { TowersModule } from "@/components/predictorwin/engine/towers-module";
import { MinesModule } from "@/components/predictorwin/engine/mines-module";
import { JournalModule } from "@/components/predictorwin/engine/journal-module";
import { getGame } from "@/lib/engine/games";
import { pageHead } from "@/lib/predictorwin";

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
  const readAccess = useServerFn(getGameAccess);
  const access = useQuery({
    queryKey: ["game-access", user?.id],
    queryFn: () => readAccess(),
    enabled: Boolean(user),
    retry: 1,
  });

  if (accountLoading || (user && access.isPending)) {
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon"><ShieldCheck /></span><h1>Vérification sécurisée</h1><p>Nous vérifions votre accès au module {game.name}.</p></div></main></Layout>;
  }

  if (!user) {
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon"><LockKeyhole /></span><span className="section-kicker">ACCÈS PERSONNEL</span><h1>Connectez-vous pour continuer.</h1><p>Votre jeu est conservé. Après connexion, vous reviendrez directement sur le moteur {game.name}.</p><SignInControl className="primary-button" callbackURL={`/jeux/${game.id}`}>Se connecter <LockKeyhole size={16} /></SignInControl><Link className="secondary-button" to="/connexion" search={{ returnTo: `/jeux/${game.id}` }}>Créer mon compte</Link></div></main></Layout>;
  }

  if (access.isError) {
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><AlertCircle /><h1>Vérification indisponible</h1><p>Le statut de votre inscription n’a pas pu être vérifié. Réessayez dans un instant.</p><button className="primary-button" onClick={() => void access.refetch()}>Réessayer</button></div></main></Layout>;
  }

  const referralLocked = ["jetx", "aviator", "instant-double"].includes(game.id) && (access.data?.referralCount ?? 0) < 5;
  if (referralLocked) {
    const count = access.data?.referralCount ?? 0;
    const inviteUrl = typeof window !== "undefined" ? window.location.origin + "/connexion?ref=" + (access.data?.referralCode ?? "") : "";
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon"><LockKeyhole /></span><span className="section-kicker">PARRAINAGE REQUIS · {game.name.toUpperCase()}</span><h1>Invitez 5 personnes pour ouvrir ce module.</h1><p>Votre progression : {count}/5 inscriptions confirmées. Partagez votre lien personnel. Dès que cinq personnes créent et confirment leur compte PredictorWin avec votre lien, {game.name} sera accessible.</p><button className="primary-button" onClick={() => void navigator.clipboard.writeText(inviteUrl)}>Copier mon lien de parrainage</button><Link className="secondary-button" to="/formation">Voir ma progression</Link></div></main></Layout>;
  }

  if (access.data?.status !== "approved") {
    const pending = access.data?.status === "pending";
    const rejected = access.data?.status === "rejected";
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon">{pending ? <Clock3 /> : <ShieldCheck />}</span><span className="section-kicker">VALIDATION DU COMPTE</span><h1>{pending ? "Votre demande est en cours d’examen." : rejected ? "Votre preuve doit être corrigée." : "Terminez votre inscription."}</h1><p>{pending ? "L’équipe doit approuver votre preuve avant l’ouverture des moteurs. Une fois validé, revenez ici : le jeu " + game.name + " s’ouvrira directement." : rejected ? "Votre dernière preuve a été refusée. Consultez votre espace d’inscription et envoyez une preuve conforme." : "Envoyez les informations et la preuve demandées. Après validation par l’administrateur, ce moteur sera accessible."}</p><Link className="primary-button" to="/inscription">Ouvrir mon inscription <ShieldCheck size={16} /></Link><button className="text-link" onClick={() => void access.refetch()}>J’ai déjà été validé · Vérifier à nouveau</button></div></main></Layout>;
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
