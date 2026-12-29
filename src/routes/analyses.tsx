import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, ArrowUpRight, History, Sigma, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAccount } from "@/hooks/use-account";
import { GameVisual } from "@/components/predictorwin/game-visuals";
import { Layout } from "@/components/predictorwin/layout";
import { SignInControl } from "@/components/predictorwin/auth-controls";
import { Card, Disclaimer, Metric, RunsHistory } from "@/components/predictorwin/engine/parts";
import { Reveal } from "@/components/predictorwin/motion";
import { GAMES } from "@/lib/engine/games";
import { clearRuns, listRuns } from "@/lib/rounds.functions";
import { getGameAccess } from "@/lib/onboarding.functions";
import { isPredictorWinAdmin } from "@/lib/admin-access";
import { pageHead } from "@/lib/predictorwin";
import { useTimezone } from "@/components/predictorwin/timezone-provider";
import { formatTimeInZone } from "@/lib/timezone";

export const Route = createFileRoute("/analyses")({
  head: () =>
    pageHead(
      "Mes analyses",
      "Choisissez votre jeu et retrouvez vos analyses enregistrées dans un espace clair.",
    ),
  component: Analyses,
});

const methods = [
  { name: "Fréquences par palier", detail: "Part des tours atteignant chaque cote, avec intervalle de confiance de Wilson à 95 %." },
  { name: "Modèle de référence", detail: "Pour un jeu Crash au taux de retour r, la probabilité d’atteindre la cote x est r / x." },
  { name: "Estimation retenue", detail: "Vos observations, pondérées par le modèle de référence tant que l’échantillon est court." },
  { name: "Fenêtre horaire", detail: "Nombre de tours pour 25 %, 50 % et 80 % de probabilité cumulée, converti en heure grâce à la cadence mesurée." },
  { name: "Scénario de sécurité", detail: "Une part de la mise retirée à la cote d’assurance, le reste à la cote visée : chaque issue est chiffrée." },
  { name: "Tests d’indépendance", detail: "Kolmogorov-Smirnov, test des séquences et autocorrélation : l’historique ressemble-t-il à du hasard ?" },
  { name: "Évaluation hors échantillon", detail: "Score de Brier calculé tour après tour, en n’utilisant que le passé, comparé au modèle de référence." },
  { name: "Mines et Towers", detail: "Probabilités exactes par tirage sans remise (Mines) ou par étage (Towers), sans approximation." },
];

function LastAnalysisTime({ value }: { value: string | number | Date | null | undefined }) {
  const { timeZone } = useTimezone();
  return <span className="mono">{formatTimeInZone(value, timeZone)}</span>;
}

function Analyses() {
  const { user } = useAccount();
  const isAdmin = isPredictorWinAdmin(user?.email);
  const client = useQueryClient();
  const runsFn = useServerFn(listRuns);
  const clearFn = useServerFn(clearRuns);
  const accessFn = useServerFn(getGameAccess);
  const access = useQuery({ queryKey: ["game-access", user?.id], queryFn: () => accessFn({ data: { game: "lucky-jet" } }), enabled: !!user && !isAdmin });
  const approved = isAdmin || access.data?.status === "approved";
  const runs = useQuery({ queryKey: ["runs", "all", user?.id], queryFn: () => runsFn({ data: {} }), enabled: !!user && approved });
  const clear = useMutation({
    mutationFn: clearFn,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["runs"] });
      toast.success("Historique des analyses vidé");
    },
    onError: () => toast.error("L’historique n’a pas pu être vidé."),
  });
  const list = runs.data ?? [];
  const byGame = GAMES.map((g) => ({ game: g, count: list.filter((r) => r.game === g.id).length, last: list.find((r) => r.game === g.id) }));
  return (
    <Layout>
      <main className="engine-page">
        <div className="page-title">
          <div className="eyebrow">
            <span className="live-dot" />
            VOTRE ESPACE D’ANALYSE
          </div>
          <h1>
            Vos jeux.
            <br />
            Vos analyses.
          </h1>
          <p>Choisissez un jeu pour ouvrir son analyse, ou retrouvez vos derniers résultats.</p>
        </div>
        {user && !approved && !access.isPending && (
          <section className="prediction-config">
            <span className="section-kicker">ACCÈS PROTÉGÉ</span>
            <h2>{access.isPending ? "Vérification de votre inscription…" : access.isError ? "Statut indisponible" : "Votre espace est disponible."}</h2>
            <p>Votre compte connecté donne accès aux modules et à votre historique.</p>
            {access.isError ? <button className="primary-button" onClick={() => void access.refetch()}>Réessayer</button> : <Link className="primary-button" to="/inscription">Ouvrir mon inscription <ArrowUpRight size={16} /></Link>}
          </section>
        )}
        <section className="analysis-game-picker" aria-label="Choisir un jeu à analyser">
          {byGame.map(({ game, count }) => <Link key={game.id} to="/jeux/$gameId" params={{ gameId: game.id }} className="analysis-game-link">
            <GameVisual id={game.id} name={game.name} />
            <span><strong>{game.name}</strong><small>{user && approved ? `${count} analyse${count > 1 ? "s" : ""}` : "Découvrir le module"}</small></span>
            <ArrowUpRight size={18} />
          </Link>)}
        </section>
        <div className="engine-grid">
          <Reveal className="span-12">
            <Card title="Historique de vos analyses" icon={<History size={19} />} hint="Vos résultats enregistrés">
              {!user ? (
                <div className="guest-note">
                  <span>Connectez-vous pour conserver et retrouver ici chaque analyse lancée.</span>
                  <SignInControl className="primary-button" callbackURL="/analyses">
                    Se connecter <ArrowUpRight size={16} />
                  </SignInControl>
                </div>
              ) : !approved ? (
                <p className="rounds-empty">Votre historique est disponible dès que votre compte est connecté.</p>
              ) : runs.isPending ? (
                <p role="status" className="rounds-empty">Chargement de vos analyses…</p>
              ) : runs.isError ? (
                <p className="form-error" role="alert">
                  L’historique n’a pas pu être chargé.{" "}
                  <button type="button" className="text-link" onClick={() => void runs.refetch()}>
                    Réessayer
                  </button>
                </p>
              ) : (
                <>
                  <div className="metric-row">
                    <Metric label="Analyses enregistrées">{list.length}</Metric>
                    <Metric label="Jeux analysés">{byGame.filter((b) => b.count > 0).length} / 8</Metric>
                    <Metric label="Dernière analyse">
                      <LastAnalysisTime value={list[0]?.computedAt} />
                    </Metric>
                  </div>
                  <RunsHistory runs={list} emptyText="Aucune analyse enregistrée. Ouvrez un module et lancez votre première analyse." />
                  {list.length > 0 && (
                    <button type="button" className="chip-button is-danger" disabled={clear.isPending} onClick={() => clear.mutate({})}>
                      <Trash2 size={14} /> Vider l’historique
                    </button>
                  )}
                </>
              )}
            </Card>
          </Reveal>
          <Reveal className="span-12">
            <details className="analysis-methods"><summary>Comprendre les méthodes de calcul <Sigma size={17} /></summary>
            <Card title="Ce que calcule le moteur" icon={<Sigma size={19} />} hint="Méthodes documentées">
              <div className="method-grid">
                {methods.map((m) => (
                  <div key={m.name} className="method">
                    <Activity size={15} />
                    <div>
                      <strong>{m.name}</strong>
                      <p>{m.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
            </details>
          </Reveal>
        </div>
        <Disclaimer />
      </main>
    </Layout>
  );
}
