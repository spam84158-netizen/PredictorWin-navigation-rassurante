import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Users, LockKeyhole, ArrowUpRight, BookOpen, Check, Clock3, ShieldCheck, Ticket } from "lucide-react";
import { useAccount } from "@/hooks/use-account";
import { getReferralStatus } from "@/lib/referral.functions";
import { SignInControl } from "@/components/predictorwin/auth-controls";
import { Layout } from "@/components/predictorwin/layout";
import { pageHead, formatDuration } from "@/lib/predictorwin";
import { welcomeVideo } from "@/lib/video";
import { isPredictorWinAdmin } from "@/lib/admin-access";
export const Route = createFileRoute("/formation")({
  head: () =>
    pageHead(
      "Guide de démarrage",
      "Un espace pédagogique pour comprendre votre inscription 1win, les codes et les modules d’analyse PredictorWin.",
    ),
  component: Formation,
});
function Formation() {
  const [duration, setDuration] = useState("--:--:--");
  const [error, setError] = useState(false);
  const { user, loading } = useAccount();
  const isAdmin = isPredictorWinAdmin(user?.email);
  const readReferral = useServerFn(getReferralStatus);
  const referral = useQuery({ queryKey: ["referral-status", user?.id], queryFn: () => readReferral(), enabled: Boolean(user) && !isAdmin, refetchInterval: 20000 });
  if (loading || (user && !isAdmin && referral.isPending)) {
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon"><Clock3 /></span><h1>Vérification de votre accès.</h1><p>Nous chargeons votre progression de parrainage.</p></div></main></Layout>;
  }
  if (!user) {
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon"><LockKeyhole /></span><h1>Connectez-vous pour accéder à la formation.</h1><p>La formation complète est débloquée après cinq inscriptions confirmées grâce à votre lien personnel.</p><SignInControl className="primary-button" callbackURL="/formation">Se connecter</SignInControl></div></main></Layout>;
  }
  if (!isAdmin && (referral.isError || !referral.data)) {
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><h1>Progression indisponible.</h1><p>Impossible de vérifier vos inscriptions parrainées. Réessayez.</p><button className="primary-button" onClick={() => void referral.refetch()}>Réessayer</button></div></main></Layout>;
  }
  if (!isAdmin && (!referral.data || !referral.data.unlocked)) {
    if (!referral.data) return <Layout><main className="content-page access-gate"><div className="access-gate-card"><h1>Progression indisponible.</h1><p>Votre progression de parrainage n’est pas disponible.</p><button className="primary-button" onClick={() => void referral.refetch()}>Réessayer</button></div></main></Layout>;
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon"><Users /></span><span className="section-kicker">DÉBLOCAGE DE LA FORMATION</span><h1>Invitez 5 personnes pour accéder à la formation.</h1><p>Vous avez {referral.data.count}/5 inscriptions confirmées. Partagez votre lien personnel. Chaque personne doit créer son compte PredictorWin et confirmer son adresse e-mail.</p><div className="referral-progress"><strong>{referral.data.count} / 5</strong><div className="referral-progress-track"><span style={{ width: Math.min(100, referral.data.count / 5 * 100) + "%" }} /></div></div><button className="primary-button" onClick={() => void navigator.clipboard.writeText(window.location.origin + "/connexion?ref=" + referral.data.code)}>Copier mon lien de parrainage</button><p className="referral-code">Code personnel : <strong>{referral.data.code}</strong></p></div></main></Layout>;
  }
  return (
    <Layout>
      <main className="content-page">
        <div className="breadcrumb">
          <Link to="/espace">Mon espace</Link>
          <span>/</span>Guide de démarrage
        </div>
        <div className="page-title">
          <div className="eyebrow">
            <BookOpen size={15} />
            Le guide PredictorWin
          </div>
          <h1>
            Les bons repères,
            <br />
            avant de commencer.
          </h1>
          <p>
            Regardez le guide, puis suivez les étapes dans l’ordre. Les consignes de connexion au
            partenaire et l’envoi de votre preuve sont regroupés sur cette page.
          </p>
        </div>
        <div className="video-layout">
          <div>
            <div className="video-screen">
              <video
                src={welcomeVideo.url}
                controls
                preload="metadata"
                playsInline
                onLoadedMetadata={(e) => setDuration(formatDuration(e.currentTarget.duration))}
                onCanPlay={() => setError(false)}
                onError={() => setError(true)}
                aria-label="Vidéo de bienvenue PredictorWin"
              />
            </div>
            {error && (
              <div className="notice video-error" role="alert">
                <Clock3 size={17} />
                <p>Le fichier n’a pas pu être chargé dans le lecteur. <a href={welcomeVideo.url} target="_blank" rel="noopener noreferrer">Ouvrir la vidéo</a></p>
              </div>
            )}
            <div className="video-caption">
              <div>
                <h2>{welcomeVideo.title}</h2>
                <p>Inscription, codes promotionnels et premiers pas</p>
              </div>
              <span aria-label="Durée de la vidéo">{duration}</span>
            </div>
            <div className="notice">
              <ShieldCheck size={17} />
              <p>
                Aucune lecture automatique. La durée réelle sera affichée en heures, minutes et
                secondes.
              </p>
            </div>
          </div>
          <aside className="panel video-aside">
            <h2>Ce que vous allez découvrir</h2>
            <div className="lesson-list">
              <div className="lesson">
                <ExternalIcon />
                <div>
                  Créer votre compte 1win<p>Choisir le bon lien et distinguer vos deux comptes.</p>
                </div>
              </div>
              <div className="lesson">
                <Ticket size={17} />
                <div>
                  Utiliser un code promotionnel<p>Copier un code et vérifier ses conditions.</p>
                </div>
              </div>
              <div className="lesson">
                <BookOpen size={17} />
                <div>
                  Explorer les modules<p>Lucky Jet, Aviator, JetX, Spaceman, Mines et Towers.</p>
                </div>
              </div>
              <div className="lesson">
                <ShieldCheck size={17} />
                <div>
                  Garder le contrôle<p>Comprendre les limites et les risques.</p>
                </div>
              </div>
            </div>
            <Link
              className="secondary-button"
              style={{ width: "100%", marginTop: 28 }}
              to="/inscription"
            >
              Retrouver les liens <ArrowUpRight size={16} />
            </Link>
          </aside>
        </div>
        <div className="training-below">
          <section className="panel training-account-steps">
            <h2>Avant d’utiliser votre lien partenaire</h2>
            <ol>
              <li>Ouvrez 1win et déconnectez uniquement une session 1win déjà ouverte sur cet appareil.</li>
              <li>Revenez dans PredictorWin, ouvrez « Liens et codes », puis choisissez le lien officiel.</li>
              <li>Pendant l’inscription, copiez le code promotionnel affiché dans PredictorWin.</li>
              <li>Suivez les étapes demandées par le partenaire et consultez ses conditions avant tout dépôt.</li>
              <li>Préparez une photo ou une vidéo montrant le formulaire avec le code, l’étape de recharge si elle est demandée, puis votre profil et votre identifiant partenaire.</li>
              <li>Masquez les mots de passe, numéros de paiement et toute autre information confidentielle avant l’envoi.</li>
            </ol>
            <p className="training-important">La déconnexion concerne uniquement une session partenaire déjà ouverte sur cet appareil. Ne transmettez jamais vos identifiants ni vos informations de paiement.</p>
            <Link className="text-link" to="/inscription">
              Préparer mon inscription <ArrowUpRight size={15} />
            </Link>
          </section>

        </div>
      </main>
    </Layout>
  );
}
function ExternalIcon() {
  return <Check size={17} />;
}
