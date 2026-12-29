import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, Check, CheckCircle2, Clock3, Copy, FileUp, Image as ImageIcon, Info, LoaderCircle, Play, ShieldCheck, Ticket, Video } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { registerUploadedProof } from "@/lib/onboarding.functions";
import { getSupabase } from "@/integrations/supabase/direct-client";
import { validateProofMeta } from "@/lib/proof-validation";
import { Layout } from "@/components/predictorwin/layout";
import { pageHead, partnerLinks, promoCodes } from "@/lib/predictorwin";
import { getOnboarding } from "@/lib/onboarding.functions";
import { PlatformLogo, PLATFORMS, SocialCard } from "@/components/predictorwin/logos";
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
  const { user } = useAccount();
  const readOnboarding = useServerFn(getOnboarding);
  const onboarding = useQuery({ queryKey: ["onboarding", user?.id], queryFn: () => readOnboarding(), enabled: Boolean(user), refetchInterval: 20000 });
  const [copied, setCopied] = useState("");
  const registerProof = useServerFn(registerUploadedProof);
  const [showProofUpload, setShowProofUpload] = useState(false);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofBusy, setProofBusy] = useState(false);
  const [proofError, setProofError] = useState("");
  async function copy(code: string) {
    if (await copyText(code)) {
      setCopied(code);
      toast.success("Code copié");
      window.setTimeout(() => setCopied((c) => (c === code ? "" : c)), 2600);
    } else toast.error("Copie indisponible. Maintenez le doigt sur le code pour le copier.");
  }
  const latestProof = onboarding.data?.proofs?.[0];
  async function uploadProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!proofFile || proofBusy) return;
    setProofBusy(true); setProofError("");
    try {
      const validation = validateProofMeta(proofFile);
      if (validation) throw new Error(validation);
      if (!user) throw new Error("Connectez-vous avant d’envoyer votre preuve.");
      const filePath = user.id + "/" + crypto.randomUUID();
      const { error: storageError } = await getSupabase().storage.from("proofs").upload(filePath, proofFile, {
        contentType: proofFile.type,
        cacheControl: "3600",
        upsert: false,
      });
      if (storageError) throw new Error("Stockage : " + storageError.message);
      try {
        await registerProof({ data: {
          filePath,
          originalName: proofFile.name.slice(0, 255),
          mimeType: proofFile.type as "image/jpeg" | "image/png" | "image/webp" | "video/mp4" | "video/webm" | "video/quicktime",
          sizeBytes: proofFile.size,
        } });
      } catch (error) {
        await getSupabase().storage.from("proofs").remove([filePath]);
        throw error;
      }
      await onboarding.refetch();
      window.location.assign("/espace");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      setProofError(message === "Failed to fetch"
        ? "Connexion au stockage interrompue. Vérifiez votre réseau et réessayez. Le fichier n’a pas été confirmé."
        : message || "L’envoi a échoué. Vérifiez votre connexion et réessayez.");
    } finally { setProofBusy(false); }
  }
  if (showProofUpload) return <Layout><main className="content-page"><button type="button" className="text-link" onClick={() => setShowProofUpload(false)}><ArrowLeft size={16}/> Retour aux liens et codes promo</button><section className="panel proof-upload-card"><span className="section-kicker">DERNIÈRE ÉTAPE · ENVOI DE LA PREUVE</span><h1>Envoyez votre photo ou vidéo.</h1><p>Choisissez un seul fichier montrant les étapes demandées. Masquez vos informations confidentielles avant l’envoi.</p><form onSubmit={(event) => void uploadProof(event)}><label className="upload-drop proof-drop" htmlFor="proof-file"><FileUp size={30}/><strong>{proofFile ? "Changer le fichier" : "Choisir une photo ou une vidéo"}</strong><span>{proofFile ? proofFile.name : "Touchez ici pour sélectionner un fichier"}</span><small>JPG, PNG, WebP, MP4, WebM ou MOV · 50 Mo maximum</small></label><input id="proof-file" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" hidden onChange={(event) => { setProofFile(event.currentTarget.files?.[0] ?? null); setProofError(""); }}/>{proofFile && <div className="proof-preview-card">{proofFile.type.startsWith("video/") ? <video className="proof-media-preview" src={URL.createObjectURL(proofFile)} controls playsInline preload="metadata"/> : <img className="proof-media-preview" src={URL.createObjectURL(proofFile)} alt="Aperçu de la photo sélectionnée"/>}<div className="proof-preview-meta"><span>{proofFile.type.startsWith("video/") ? <Video size={16}/> : <ImageIcon size={16}/>} {proofFile.name}</span><span>{(proofFile.size / (1024 * 1024)).toFixed(1)} Mo</span></div></div>}{proofError && <p className="form-error" role="alert">{proofError}</p>}<button className="primary-button auth-submit" type="submit" disabled={!proofFile || proofBusy}>{proofBusy ? <><LoaderCircle size={18}/> Envoi en cours…</> : <><CheckCircle2 size={18}/> Envoyer ma preuve</>}</button></form><div className="notice"><ShieldCheck size={18}/><p>Votre fichier reste privé et sera transmis à l’équipe chargée de vérifier votre dossier.</p></div></section></main></Layout>;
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
          <div className="eyebrow"><span className="live-dot" /> LIENS ET CODES PROMO</div>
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
            <p>Deux liens mènent à la même inscription : si le premier ne s’ouvre pas, utilisez le second. Consultez le guide avant de commencer.</p>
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
              <p>Chaque code peut avoir ses propres conditions. Consultez-les sur 1win avant de continuer.</p>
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
          <Link className="primary-button" to="/guide">
            Voir le guide <ArrowUpRight size={17} />
          </Link>
        </Reveal>

        <section className="panel upload-panel partner-done-panel">
          <span className="section-kicker">DERNIÈRE ÉTAPE</span>
          <h2>Vous avez terminé sur la plateforme partenaire ?</h2>
          <p>Revenez ici et appuyez sur le bouton pour envoyer une seule photo ou vidéo de votre parcours.</p>
          <button className="primary-button" type="button" onClick={() => { setShowProofUpload(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
            C’est fait <ArrowUpRight size={18} />
          </button>
        </section>
      </main>
    </Layout>
  );
}
