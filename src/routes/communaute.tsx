import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, BellRing, MessagesSquare, ShieldCheck } from "lucide-react";
import { Layout } from "@/components/predictorwin/layout";
import { SocialCard } from "@/components/predictorwin/logos";
import { Reveal } from "@/components/predictorwin/motion";
import { pageHead } from "@/lib/predictorwin";

export const Route = createFileRoute("/communaute")({
  head: () =>
    pageHead("Communauté WhatsApp et Telegram", "Rejoignez la chaîne WhatsApp et le canal Telegram officiels de PredictorWin."),
  component: Community,
});

function Community() {
  return (
    <Layout>
      <main className="content-page">
        <div className="page-title">
          <div className="eyebrow">
            <span className="live-dot" />
            LA COMMUNAUTÉ
          </div>
          <h1>
            Deux canaux officiels.
            <br />
            Choisissez le vôtre.
          </h1>
          <p>Les annonces, les nouveautés du moteur et les guides sont partagés sur WhatsApp et Telegram. Un clic suffit pour rejoindre.</p>
        </div>
        <div className="social-grid is-page">
          <Reveal>
            <SocialCard network="whatsapp" />
          </Reveal>
          <Reveal delay={90}>
            <SocialCard network="telegram" />
          </Reveal>
        </div>
        <div className="feature-grid three">
          <Reveal className="feature-tile">
            <span className="feature-icon">
              <BellRing size={19} />
            </span>
            <h3>Les nouveautés d’abord</h3>
            <p>Chaque nouveau module et chaque amélioration du moteur y sont annoncés.</p>
          </Reveal>
          <Reveal className="feature-tile" delay={70}>
            <span className="feature-icon">
              <MessagesSquare size={19} />
            </span>
            <h3>Des guides pas à pas</h3>
            <p>Inscription, codes promotionnels, lecture des analyses : les explications utiles, au bon moment.</p>
          </Reveal>
          <Reveal className="feature-tile" delay={140}>
            <span className="feature-icon">
              <ShieldCheck size={19} />
            </span>
            <h3>Les seuls canaux officiels</h3>
            <p>PredictorWin ne vous demandera jamais un mot de passe ni un paiement par message privé.</p>
          </Reveal>
        </div>
        <Link className="text-link" to="/inscription" style={{ marginTop: 28 }}>
          Retrouver les liens partenaires et les codes <ArrowUpRight size={15} />
        </Link>
      </main>
    </Layout>
  );
}
