import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, CirclePlay, FileImage, Link2, ShieldCheck, Ticket, Video } from "lucide-react";
import { Layout } from "@/components/predictorwin/layout";
import { pageHead } from "@/lib/predictorwin";
import { welcomeVideo } from "@/lib/video";

export const Route = createFileRoute("/guide")({
  head: () => pageHead(
    "Guide de démarrage PredictorWin",
    "Les étapes claires pour utiliser vos liens, votre code promo et transmettre votre preuve.",
  ),
  component: GuidePage,
});

const steps = [
  {
    number: "01",
    icon: Link2,
    title: "Ouvrir le lien officiel",
    description: "Accédez à « Liens et codes promo », puis ouvrez le lien du partenaire. Le site du partenaire s’ouvre séparément.",
  },
  {
    number: "02",
    icon: Ticket,
    title: "Utiliser le code promo",
    description: "Copiez le code affiché dans PredictorWin et saisissez-le sur le formulaire du partenaire, si celui-ci le propose.",
  },
  {
    number: "03",
    icon: CheckCircle2,
    title: "Terminer puis revenir",
    description: "Suivez les étapes du partenaire. Quand vous avez terminé, revenez dans PredictorWin et appuyez sur « C’est fait ».",
  },
  {
    number: "04",
    icon: FileImage,
    title: "Envoyer votre preuve",
    description: "Sélectionnez une seule photo ou vidéo lisible. Vérifiez l’aperçu, puis appuyez sur « Envoyer ma preuve ».",
  },
];

function GuidePage() {
  return (
    <Layout>
      <main className="content-page pw-guide">
        <Link to="/" className="pw-guide-back"><ArrowLeft size={16} /> Accueil</Link>

        <section className="pw-guide-hero">
          <div className="pw-guide-hero-copy">
            <span className="pw-guide-eyebrow"><BookOpen size={15} /> CENTRE D’AIDE · PREDICTORWIN</span>
            <h1>Un parcours clair.<br /><em>Une étape après l’autre.</em></h1>
            <p>Tout est expliqué ici : ouvrir le lien, utiliser le code, revenir dans l’application et envoyer votre preuve.</p>
            <Link to="/inscription" className="pw-guide-primary">Ouvrir les liens et codes promo <ArrowRight size={18} /></Link>
          </div>
          <div className="pw-guide-hero-mark" aria-hidden="true">
            <span className="pw-guide-mark-ring"><BookOpen size={54} /></span>
            <span className="pw-guide-mark-caption">VOTRE GUIDE</span>
          </div>
        </section>

        <section className="pw-guide-read-card" aria-label="Lire le guide sans vidéo">
          <span className="pw-guide-read-visual" aria-hidden="true"><FileImage size={30} /><i /><i /><i /></span>
          <div className="pw-guide-read-copy">
            <span className="pw-guide-eyebrow">VOUS PRÉFÉREZ LIRE ?</span>
            <h2>Suivez les étapes à votre rythme.</h2>
            <p>La version écrite reprend les actions dans l’ordre. Aucun besoin de lancer la vidéo.</p>
          </div>
          <a href="#pw-guide-steps-title" className="pw-guide-primary">Lire les étapes <ArrowRight size={17} /></a>
        </section>

        <section className="pw-guide-video-section" aria-labelledby="pw-guide-video-title">
          <div className="pw-guide-section-heading">
            <div><span className="pw-guide-eyebrow">À REGARDER AVANT DE COMMENCER</span><h2 id="pw-guide-video-title">Le guide vidéo</h2></div>
            <span className="pw-guide-section-index">01 / VIDÉO</span>
          </div>
          <div className="pw-guide-video-card">
            <div className="pw-guide-video">
              <video src={welcomeVideo.url} controls playsInline preload="metadata" aria-label="Vidéo de démarrage PredictorWin">
                Votre navigateur ne peut pas lire cette vidéo.
              </video>
            </div>
            <div className="pw-guide-video-info">
              <span className="pw-guide-video-icon"><CirclePlay size={22} /></span>
              <div><h3>{welcomeVideo.title}</h3><p>Présentation du parcours et des actions à effectuer.</p></div>
              <a href={welcomeVideo.url} target="_blank" rel="noopener noreferrer" className="pw-guide-video-link">Ouvrir la vidéo <Video size={16} /></a>
            </div>
          </div>
        </section>

        <section className="pw-guide-steps-section" aria-labelledby="pw-guide-steps-title">
          <div className="pw-guide-section-heading">
            <div><span className="pw-guide-eyebrow">VOTRE PARCOURS</span><h2 id="pw-guide-steps-title">Les quatre étapes</h2></div>
            <span className="pw-guide-section-index">02 / ACTIONS</span>
          </div>
          <div className="pw-guide-steps">
            {steps.map((step) => {
              const Icon = step.icon;
              return <article className="pw-guide-step" key={step.number}>
                <div className="pw-guide-step-top"><span>{step.number}</span><Icon size={21} /></div>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>;
            })}
          </div>
        </section>

        <section className="pw-guide-security">
          <ShieldCheck size={24} />
          <div><h2>Protégez vos informations</h2><p>Avant l’envoi, masquez les mots de passe, les numéros de paiement et toute donnée confidentielle. PredictorWin ne vous demandera jamais le mot de passe de votre compte partenaire.</p></div>
        </section>

        <section className="pw-guide-finish">
          <div><span className="pw-guide-eyebrow">PRÊT À COMMENCER ?</span><h2>Retrouvez les liens et les codes promo.</h2><p>Une fois les étapes terminées, le bouton « C’est fait » vous ramène directement à l’import de votre preuve.</p></div>
          <Link to="/inscription" className="pw-guide-primary">Ouvrir les liens et codes <ArrowRight size={18} /></Link>
        </section>
      </main>
    </Layout>
  );
}
