import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Clock3,
  Info,
  Play,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { Layout } from "@/components/predictorwin/layout";
import { pageHead, formatDuration } from "@/lib/predictorwin";
import { welcomeVideo } from "@/lib/video";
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
  return (
    <Layout>
      <main className="content-page">
        <div className="breadcrumb">
          <Link to="/inscription">Partenaires</Link>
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
            Un espace pour comprendre chaque étape, sans se presser. Vous choisissez quand regarder
            la vidéo et quand passer à la suite.
          </p>
        </div>
        <div className="video-layout">
          <div>
            <div className="video-screen">
              {welcomeVideo.url && !error ? (
                <video
                  controls
                  preload="none"
                  playsInline
                  onLoadedMetadata={(e) => setDuration(formatDuration(e.currentTarget.duration))}
                  onError={() => setError(true)}
                  aria-label="Vidéo de bienvenue PredictorWin"
                >
                  <source src={welcomeVideo.url} />
                </video>
              ) : (
                <>
                  <div className="video-icon">
                    <Play size={27} />
                  </div>
                  <h2>
                    {error ? "La vidéo ne peut pas être lue." : "Votre guide vidéo arrive bientôt."}
                  </h2>
                  <p>
                    {error
                      ? "Vérifiez votre connexion. Vous pouvez suivre les étapes écrites ci-dessous."
                      : "La vidéo de bienvenue n’a pas encore été ajoutée. Retrouvez les étapes essentielles ci-dessous."}
                  </p>
                  <span className="video-status">
                    <Clock3 size={13} />
                    {error ? "Lecture indisponible" : "Durée disponible après ajout de la vidéo"}
                  </span>
                </>
              )}
            </div>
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
          <section className="panel">
            <h2>En attendant, suivez ces étapes.</h2>
            <ol>
              <li>Ouvrez la page d’inscription partenaire.</li>
              <li>Copiez un code et choisissez votre lien.</li>
              <li>Sur 1win, vérifiez les conditions du code.</li>
              <li>Revenez sur PredictorWin pour découvrir les jeux.</li>
            </ol>
            <Link className="text-link" to="/inscription">
              Préparer mon inscription <ArrowUpRight size={15} />
            </Link>
          </section>
          <section className="panel">
            <h2>Quelques réponses utiles.</h2>
            <details className="faq-item">
              <summary>La vidéo est-elle obligatoire ?</summary>
              <p>Non. Le guide est facultatif et ne bloque pas votre accès aux jeux.</p>
            </details>
            <details className="faq-item">
              <summary>Mes deux comptes sont-ils les mêmes ?</summary>
              <p>Non. Votre compte PredictorWin et votre compte 1win sont distincts.</p>
            </details>
            <details className="faq-item">
              <summary>Les résultats sont-ils garantis ?</summary>
              <p>
                Non. Ces jeux impliquent de l’aléatoire et des risques de pertes. Les résultats
                passés ne garantissent jamais les résultats futurs.
              </p>
            </details>
          </section>
        </div>
      </main>
    </Layout>
  );
}
function ExternalIcon() {
  return <Check size={17} />;
}
