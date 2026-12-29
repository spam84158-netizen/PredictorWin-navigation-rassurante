import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Copy, Info, Play, ShieldCheck, Ticket, Upload, LogOut } from "lucide-react";
import { useState } from "react";
import { Layout } from "@/components/predictorwin/layout";
import { pageHead, partnerLinks, promoCodes } from "@/lib/predictorwin";
import { ProofPanel } from "@/components/predictorwin/proof-panel";
import { GameReel } from "@/components/predictorwin/game-cards";
import { PlatformLogo, PLATFORMS, SocialCard } from "@/components/predictorwin/logos";
import { SignInControl } from "@/components/predictorwin/auth-controls";
import { Reveal } from "@/components/predictorwin/motion";
import { useAccount } from "@/hooks/use-account";
import { toast } from "sonner";

export const Route = createFileRoute("/inscription")({
  head: () =>
    pageHead(
      "Partenaires et codes promo",
      "Les liens d’inscription 1win, les codes promotionnels à copier en un clic et les canaux WhatsApp et Telegram de PredictorWin.",
    ),
  component: Inscription,
});

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

function Inscription() {
  const { user, loading } = useAccount();
  const [copied, setCopied] = useState("");
  const [showPartnerLinks, setShowPartnerLinks] = useState(false);
  async function copy(code: string) {
    if (await copyText(code)) {
      setCopied(code);
      toast.success("Code copié");
      window.setTimeout(() => setCopied((c) => (c === code ? "" : c)), 2600);
    } else toast.error("Copie indisponible. Maintenez le doigt sur le code pour le copier.");
  }
  return (
    <Layout>
      <main className="content-page partner-page">
        <Link to="/plateformes" className="text-link">← Annuler et changer d’application</Link>
        <div className="page-title">
          <div className="eyebrow"><span className="live-dot" /> ESPACE DE PRÉPARATION · VALIDATION REQUISE</div>
          <h1>Votre accès se prépare.</h1>
          <p>Découvrez les jeux disponibles. Complétez ensuite votre parcours 1win et envoyez toutes vos preuves. Les moteurs seront ouverts après vérification.</p>
        </div>
        <section className="waiting-games">
          <div className="section-heading"><div><span className="section-kicker">VOTRE FUTUR CATALOGUE</span><h2>Les jeux qui vous attendent.</h2></div><span className="status-badge">Accès après validation</span></div>
          <GameReel />
        </section>

        <section className="partner-instructions panel">
          <div className="partner-card-head"><span className="partner-icon"><LogOut size={23} /></span><div><span className="section-kicker">AVANT D’OUVRIR LE PARTENAIRE</span><h2>Préparez votre session 1win</h2></div></div>
          <p>Déconnectez les sessions 1win déjà ouvertes sur cet appareil avant de poursuivre. Si vous possédez déjà un compte, respectez les conditions de 1win : ne créez pas de compte en double si cela est interdit. PredictorWin ne demande jamais votre mot de passe 1win.</p>
          {user ? <button type="button" className="primary-button" onClick={() => setShowPartnerLinks(true)}>{showPartnerLinks ? "Liens disponibles ci-dessous" : "J’ai compris · Afficher les liens"} <ArrowUpRight size={16}/></button> : <SignInControl className="primary-button" callbackURL="/inscription">Créer mon compte ou me connecter <ArrowUpRight size={16}/></SignInControl>}
        </section>
        <div className="notice"><Info size={18}/><p>Prenez une capture à chaque étape : formulaire avec code promo (masquez les informations confidentielles), rechargement de 3 000 selon la devise et les conditions du partenaire, puis profil avec votre identifiant 1win. Vous pouvez aussi enregistrer une vidéo complète de A à Z. Un dépôt ne garantit aucun gain ni prédiction fiable.</p></div>
        <ol className="partner-steps" aria-label="Étapes de l’inscription">
          <li>
            <span>1</span>
            <div>
              Ouvrir le lien<small>Le site partenaire s’ouvre dans un nouvel onglet</small>
            </div>
          </li>
          <li>
            <span>2</span>
            <div>
              Copier un code<small>À saisir pendant votre inscription</small>
            </div>
          </li>
          <li>
            <span>3</span>
            <div>
              Revenir ici<small>Rejoignez la communauté et suivez votre preuve</small>
            </div>
          </li>
        </ol>

        <div className="partner-layout">
          <Reveal as="section" className="partner-card">
            <div className="partner-card-head">
              <PlatformLogo name="1Win" size="lg" />
              <div>
                <span className="section-kicker">ÉTAPE 1 · PARTENAIRE OFFICIEL</span>
                <h2>Créer votre compte 1win</h2>
              </div>
            </div>
            <p>Deux liens mènent à la même inscription : si le premier ne s’ouvre pas chez vous, utilisez le second. Ouvrez-les uniquement après avoir lu les consignes ci-dessus.</p>
            <div className="partner-cta">
              {showPartnerLinks ? partnerLinks.map((link, i) => (
                <a
                  className={i === 0 ? "partner-open is-main" : "partner-open"}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  key={link.name}
                >
                  <span>
                    <strong>{i === 0 ? "Ouvrir l’inscription 1win" : "Ouvrir le lien alternatif"}</strong>
                    <small>{link.name} · 1win.ci</small>
                  </span>
                  <ArrowUpRight size={22} />
                </a>
              )) : <p className="notice-text">Les liens apparaîtront après confirmation de lecture des consignes ci-dessus.</p>}
            </div>
            <div className="notice">
              <ShieldCheck size={16} />
              <p>Votre compte 1win est distinct de votre compte PredictorWin. Nous ne demandons jamais son mot de passe.</p>
            </div>
          </Reveal>

          <Reveal as="section" className="partner-card" delay={90}>
            <div className="partner-card-head">
              <span className="partner-icon">
                <Ticket size={24} />
              </span>
              <div>
                <span className="section-kicker">ÉTAPE 2 · CODES PROMOTIONNELS</span>
                <h2>Copier votre code</h2>
              </div>
            </div>
            <p>Touchez un code pour le copier, puis collez-le dans le champ « code promo » de l’inscription.</p>
            <div className="coupon-list">
              {promoCodes.map((code) => (
                <div className={copied === code ? "coupon is-copied" : "coupon"} key={code}>
                  <div className="coupon-code">
                    <small>CODE PROMO</small>
                    <code>{code}</code>
                  </div>
                  <button type="button" className="coupon-copy" onClick={() => void copy(code)} aria-label={`Copier le code ${code}`}>
                    {copied === code ? <Check size={17} /> : <Copy size={17} />}
                    {copied === code ? "Code copié" : "Copier"}
                  </button>
                </div>
              ))}
            </div>
            <div className="notice">
              <Info size={16} />
              <p>Les codes ne sont liés à aucun lien précis. Vérifiez leurs conditions sur 1win ; PredictorWin ne peut pas confirmer leur utilisation.</p>
            </div>
          </Reveal>
        </div>

        <Reveal as="section" className="platforms-strip">
          <div>
            <span className="section-kicker">PLATEFORMES COMPATIBLES AVEC LE MOTEUR</span>
            <p>Les modules d’analyse fonctionnent avec les tours que vous observez, quelle que soit votre plateforme.</p>
          </div>
          <div className="platforms-row">
            {PLATFORMS.map((p) => (
              <PlatformLogo key={p} name={p} />
            ))}
          </div>
        </Reveal>

        <section className="partner-community" aria-label="Communauté">
          <span className="section-kicker">ÉTAPE 3 · LA COMMUNAUTÉ</span>
          <div className="social-grid">
            <Reveal>
              <SocialCard network="whatsapp" />
            </Reveal>
            <Reveal delay={90}>
              <SocialCard network="telegram" />
            </Reveal>
          </div>
        </section>

        <Reveal as="section" className="guide-callout">
          <span className="video-icon" style={{ width: 50, height: 50, margin: 0 }}>
            <Play size={20} />
          </span>
          <div>
            <h2>Un guide, quand vous en avez besoin.</h2>
            <p>Retrouvez chaque étape du parcours expliquée pas à pas.</p>
          </div>
          <Link className="primary-button" to="/formation">
            Voir le guide <ArrowUpRight size={17} />
          </Link>
        </Reveal>

        {loading ? (
          <p role="status">Vérification de votre connexion…</p>
        ) : user ? (
          <ProofPanel userId={user.id} />
        ) : (
          <section className="panel upload-panel">
            <h2>
              <Upload size={21} />
              Votre preuve, dans votre espace privé.
            </h2>
            <p>Connectez-vous pour importer votre photo ou vidéo d’inscription et suivre son statut.</p>
            <SignInControl className="primary-button" callbackURL="/inscription">
              Se connecter pour importer <ArrowUpRight size={17} />
            </SignInControl>
          </section>
        )}
      </main>
    </Layout>
  );
}
