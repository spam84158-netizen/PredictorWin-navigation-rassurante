import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Clock3, Copy, Play, ShieldCheck, Ticket, Upload } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Layout } from "@/components/predictorwin/layout";
import { pageHead, partnerLinks, promoCodes } from "@/lib/predictorwin";
import { ProofPanel } from "@/components/predictorwin/proof-panel";
import { getOnboarding } from "@/lib/onboarding.functions";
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
  const readOnboarding = useServerFn(getOnboarding);
  const onboarding = useQuery({ queryKey: ["onboarding", user?.id], queryFn: () => readOnboarding(), enabled: Boolean(user), refetchInterval: 20000 });
  const [copied, setCopied] = useState("");
  async function copy(code: string) {
    if (await copyText(code)) {
      setCopied(code);
      toast.success("Code copié");
      window.setTimeout(() => setCopied((c) => (c === code ? "" : c)), 2600);
    } else toast.error("Copie indisponible. Maintenez le doigt sur le code pour le copier.");
  }
  if (loading || (user && onboarding.isPending)) {
    return <Layout><main className="content-page access-gate"><div className="access-gate-card" role="status"><span className="access-gate-icon"><Clock3 /></span><h1>Chargement de votre espace</h1><p>Nous préparons votre parcours.</p></div></main></Layout>;
  }
  const latestProof = onboarding.data?.proofs?.[0];
  if (user && latestProof?.status === "pending") {
    return <Layout><main className="content-page"><section className="panel proof-status-page" aria-live="polite">
      <span className="proof-status-icon"><Clock3 size={30} /></span>
      <span className="section-kicker">DOSSIER DE VÉRIFICATION</span>
      <h2>Votre demande est en cours de traitement.</h2>
      <p>Votre photo ou vidéo a bien été reçue. Notre équipe vérifie votre dossier. Le résultat apparaîtra ici.</p>
      {latestProof.preview_url && (latestProof.mime_type?.startsWith("video/") ? <video className="proof-media-preview" src={latestProof.preview_url} controls playsInline preload="metadata" /> : latestProof.mime_type?.startsWith("image/") ? <img className="proof-media-preview" src={latestProof.preview_url} alt="Preuve envoyée" /> : null)}
      <div className="proof-status-line"><span>Statut</span><strong>En attente de vérification</strong></div>
      <small>Vous n’avez rien d’autre à envoyer pour le moment.</small>
    </section></main></Layout>;
  }
  return (
    <Layout>
      <main className="content-page partner-page">
        <Link to="/plateformes" className="text-link">← Annuler et changer d’application</Link>
        <div className="page-title">
          <div className="eyebrow"><span className="live-dot" /> ESPACE PARTENAIRE</div>
          <h1>Votre parcours, étape par étape.</h1>
          <p>Retrouvez les liens officiels, copiez votre code, puis envoyez une photo ou une vidéo depuis votre espace.</p>
        </div>

        <div className="partner-layout">
          <Reveal as="section" className="partner-card" id="partner-links">
            <div className="partner-card-head">
              <PlatformLogo name="1Win" size="lg" />
              <div>
                <span className="section-kicker">ÉTAPE 1 · PARTENAIRE OFFICIEL</span>
                <h2>Créer votre compte 1win</h2>
              </div>
            </div>
            <p>Deux liens mènent à la même inscription : si le premier ne s’ouvre pas chez vous, utilisez le second. Ouvrez-les uniquement après avoir lu les consignes ci-dessus.</p>
            <div className="partner-cta">
              {partnerLinks.map((link, i) => (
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
              ))}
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
