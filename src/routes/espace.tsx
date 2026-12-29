import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, ArrowUpRight, BookOpen, History, Ticket, UserRound, ShieldCheck } from "lucide-react";
import { useAccount } from "@/hooks/use-account";
import { Layout } from "@/components/predictorwin/layout";
import { AccountControls, SignInControl, SignUpControl } from "@/components/predictorwin/auth-controls";
import { GameCards } from "@/components/predictorwin/game-cards";
import { Card, RunsHistory } from "@/components/predictorwin/engine/parts";
import { SocialCard } from "@/components/predictorwin/logos";
import { listRuns } from "@/lib/rounds.functions";
import { getGameAccess } from "@/lib/onboarding.functions";
import { pageHead } from "@/lib/predictorwin";
import { isPredictorWinAdmin } from "@/lib/admin-access";

export const Route = createFileRoute("/espace")({
  head: () => pageHead("Mon espace", "Vos modules d’analyse, vos dernières analyses et votre parcours PredictorWin."),
  component: Espace,
});

function Espace() {
  const { user, loading } = useAccount();
  const admin = isPredictorWinAdmin(user?.email);
  const runsFn = useServerFn(listRuns);
  const accessFn = useServerFn(getGameAccess);
  const access = useQuery({ queryKey: ["game-access", user?.id], queryFn: () => accessFn({ data: { game: "lucky-jet" } }), enabled: !!user && !admin, refetchInterval: 20000 });
  const previousAccess = useRef<string | undefined>(undefined);
  useEffect(() => {
    const status = access.data?.status;
    if (previousAccess.current && previousAccess.current !== "approved" && status === "approved") {
      toast.success("Votre inscription 1win a été approuvée. Tous les moteurs sont maintenant accessibles.");
    }
    if (status) previousAccess.current = status;
  }, [access.data?.status]);
  const runs = useQuery({ queryKey: ["runs", "all", user?.id], queryFn: () => runsFn({ data: {} }), enabled: !!user && (admin || access.data?.status === "approved") });
  return (
    <Layout>
      <main className="content-page">
        {loading ? (
          <p role="status">Ouverture de votre espace…</p>
        ) : !user ? (
          <div className="account-gate">
            <span className="small-logo" style={{ margin: "0 auto 16px" }}>
              <UserRound size={19} />
            </span>
            <h1>Votre espace PredictorWin</h1>
            <p>Connectez-vous pour conserver vos tours, retrouver l’historique de vos analyses et suivre votre parcours partenaire.</p>
            <div className="auth-choices">
              <SignInControl className="primary-button">
                Se connecter <ArrowUpRight size={17} />
              </SignInControl>
              <SignUpControl />
            </div>
            <Link className="text-link" to="/jeux" style={{ marginTop: 22 }}>
              Explorer les modules sans compte <ArrowUpRight size={15} />
            </Link>
          </div>
        ) : admin ? (
          <>
            <div className="hub-head">
              <div className="hub-user">
                {user.image ? <img src={user.image} alt="" /> : <span className="user-initial">{(user.name ?? user.email ?? "P").slice(0, 1).toUpperCase()}</span>}
                <div>
                  <span className="eyebrow"><span className="live-dot" /> ESPACE ADMINISTRATEUR</span>
                  <h1>Bonjour{user.name ? ", " + user.name.split(" ")[0] : ""}.</h1>
                  <p>{user.email ?? "Compte administrateur"}</p>
                </div>
              </div>
              <AccountControls />
            </div>
            <section className="access-gate-card">
              <span className="access-gate-icon"><ShieldCheck /></span>
              <h2>Gestion de PredictorWin</h2>
              <p>Accédez directement aux demandes des membres et aux outils de suivi.</p>
              <Link className="primary-button" to="/admin">Ouvrir les demandes à vérifier <ArrowUpRight size={17}/></Link>
            </section>
            <div className="hub-shortcuts">
              <Link to="/analyses" className="hub-shortcut"><Activity size={20}/><strong>Tableau de bord</strong><small>Analyses et statistiques</small></Link>
              <Link to="/inscription" className="hub-shortcut"><Ticket size={20}/><strong>Liens et codes promo</strong><small>Parcours partenaire</small></Link>
              <Link to="/guide" className="hub-shortcut"><BookOpen size={20}/><strong>Guide vidéo</strong><small>Vidéo et étapes</small></Link>
            </div>
            <h2 className="hub-title">Catalogue des jeux</h2>
            <GameCards />
          </>
        ) : access.isPending ? (
          <div className="access-gate-card"><span className="access-gate-icon"><ShieldCheck /></span><h1>Vérification de votre accès</h1><p>Nous vérifions le statut de vos preuves.</p></div>
        ) : access.isError ? (
          <div className="access-gate-card"><h1>Vérification indisponible</h1><p>Votre statut ne peut pas être chargé. Réessayez dans un instant.</p><button className="primary-button" onClick={() => void access.refetch()}>Réessayer</button></div>
        ) : access.data?.status !== "approved" ? (
          <section className="waiting-dashboard">
            <div className="access-gate-card">
              <span className="access-gate-icon">{access.data?.status === "pending" ? <Activity /> : <ShieldCheck />}</span>
              <span className="section-kicker">ACCÈS EN ATTENTE</span>
              <h1>{access.data?.status === "pending" ? "Vos preuves sont en vérification." : access.data?.status === "rejected" ? "Vos preuves doivent être complétées." : "Terminez votre parcours partenaire."}</h1>
              <p>{access.data?.status === "pending" ? "Votre catalogue est prêt. Dès que l’administrateur approuve vos preuves, toutes les analyses seront accessibles ici." : "Ouvrez votre espace de préparation, suivez les étapes 1win et envoyez les captures demandées."}</p>
              <Link className="primary-button" to="/plateformes">Continuer mon parcours <ArrowUpRight size={17}/></Link>
            </div>
            <div className="section-heading"><div><span className="section-kicker">APERÇU DES JEUX</span><h2>Les modules disponibles après validation.</h2></div></div>
            <GameCards />
          </section>
        ) : (
          <>
            <div className="hub-head">
              <div className="hub-user">
                {user.image ? <img src={user.image} alt="" /> : <span className="user-initial">{(user.name ?? user.email ?? "P").slice(0, 1).toUpperCase()}</span>}
                <div>
                  <span className="eyebrow">
                    <span className="live-dot" />
                    MON ESPACE
                  </span>
                  <h1>Bonjour{user.name ? `, ${user.name.split(" ")[0]}` : ""}.</h1>
                  <p>{user.email ?? "Compte PredictorWin"}</p>
                </div>
              </div>
              <AccountControls />
            </div>
            <div className="hub-shortcuts">
              <Link to="/analyses" className="hub-shortcut">
                <Activity size={20} />
                <strong>Tableau de bord</strong>
                <small>Toutes vos analyses, jeu par jeu</small>
              </Link>
              <Link to="/inscription" className="hub-shortcut">
                <Ticket size={20} />
                <strong>Partenaires et codes</strong>
                <small>Liens, codes promo et preuve</small>
              </Link>
              <Link to="/guide" className="hub-shortcut">
                <BookOpen size={20} />
                <strong>Formation</strong>
                <small>Le guide de démarrage</small>
              </Link>
            </div>
            <h2 className="hub-title">Vos modules d’analyse</h2>
            <GameCards />
            <div className="engine-grid" style={{ marginTop: 28 }}>
              <div className="span-12">
                <Card title="Analyses récentes" icon={<History size={19} />} hint="Horodatage à la seconde">
                  {runs.isError ? (
                    <p className="form-error" role="alert">
                      Vos analyses n’ont pas pu être chargées.{" "}
                      <button type="button" className="text-link" onClick={() => void runs.refetch()}>
                        Réessayer
                      </button>
                    </p>
                  ) : (
                    <RunsHistory runs={(runs.data ?? []).slice(0, 8)} emptyText="Aucune analyse enregistrée. Ouvrez un module et lancez votre première analyse." />
                  )}
                </Card>
              </div>
            </div>
            <div className="social-grid" style={{ marginTop: 22 }}>
              <SocialCard network="whatsapp" />
              <SocialCard network="telegram" />
            </div>
          </>
        )}
      </main>
    </Layout>
  );
}
