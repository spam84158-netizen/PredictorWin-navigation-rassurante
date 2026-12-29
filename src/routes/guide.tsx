import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, BookOpen, ShieldCheck, Ticket, Video } from "lucide-react";
import { Layout } from "@/components/predictorwin/layout";
import { pageHead } from "@/lib/predictorwin";
import { welcomeVideo } from "@/lib/video";

export const Route = createFileRoute("/guide")({
  head: () =>
    pageHead(
      "Guide vidéo PredictorWin",
      "Regardez la vidéo de démarrage et retrouvez les étapes utiles de votre parcours PredictorWin.",
    ),
  component: GuidePage,
});

function GuidePage() {
  return (
    <Layout>
      <main className="content-page guide-page">
        <div className="breadcrumb">
          <Link to="/espace">Mon espace</Link>
          <span>/</span>
          Guide de démarrage
        </div>

        <div className="page-title">
          <div className="eyebrow"><BookOpen size={15} /> GUIDE PREDICTORWIN</div>
          <h1>Votre guide, au même endroit.</h1>
          <p>Regardez la vidéo, puis suivez les étapes dans l’ordre. Les liens, les codes promo et l’envoi de votre preuve sont accessibles depuis la même rubrique.</p>
        </div>

        <section className="panel guide-video-panel">
          <div className="partner-card-head">
            <span className="partner-icon"><Video size={24} /></span>
            <div>
              <span className="section-kicker">VIDÉO DE DÉMARRAGE</span>
              <h2>{welcomeVideo.title}</h2>
            </div>
          </div>
          <div className="video-screen">
            <video
              src={welcomeVideo.url}
              controls
              playsInline
              preload="metadata"
              aria-label="Guide vidéo PredictorWin"
            >
              Votre navigateur ne peut pas lire cette vidéo.
            </video>
          </div>
          <p className="guide-video-fallback">Si le lecteur ne démarre pas, <a href={welcomeVideo.url} target="_blank" rel="noopener noreferrer">ouvrez la vidéo directement</a>.</p>
        </section>

        <section className="panel training-account-steps guide-steps">
          <span className="section-kicker">LES ÉTAPES À SUIVRE</span>
          <h2>Votre parcours en quelques étapes</h2>
          <ol>
            <li>Ouvrez la rubrique « Liens et codes promo » et choisissez le lien officiel du partenaire.</li>
            <li>Copiez le code promo affiché dans PredictorWin et utilisez-le dans le formulaire du partenaire.</li>
            <li>Terminez les étapes demandées sur le site du partenaire, en vérifiant ses conditions.</li>
            <li>Revenez dans PredictorWin et appuyez sur « C’est fait » pour accéder à l’import de votre preuve.</li>
            <li>Envoyez une photo ou une vidéo. Masquez les mots de passe, numéros de paiement et autres données privées.</li>
          </ol>
          <div className="notice">
            <ShieldCheck size={18} />
            <p>Ne communiquez jamais votre mot de passe partenaire ni vos informations de paiement à PredictorWin.</p>
          </div>
          <Link className="primary-button guide-links-button" to="/inscription">
            <Ticket size={17} /> Ouvrir les liens et codes promo <ArrowUpRight size={17} />
          </Link>
        </section>
      </main>
    </Layout>
  );
}
