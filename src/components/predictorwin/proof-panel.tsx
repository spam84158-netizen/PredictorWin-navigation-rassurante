import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Upload, ShieldCheck, CheckCircle2, Clock3, Image as ImageIcon, Video } from "lucide-react";
import { getOnboarding, savePlatform, registerUploadedProof } from "@/lib/onboarding.functions";
import { getSupabase } from "@/integrations/supabase/direct-client";
import { validateProofMeta } from "@/lib/proof-validation";
import { toast } from "sonner";
import { PlatformLogo } from "./logos";

export function ProofPanel({ userId }: { userId: string }) {
  const client = useQueryClient();
  const get = useServerFn(getOnboarding);
  const save = useServerFn(savePlatform);
  const registerUpload = useServerFn(registerUploadedProof);
  const query = useQuery({ queryKey: ["onboarding", userId], queryFn: () => get(), refetchInterval: 20000 });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const platform = useMutation({
    mutationFn: save,
    onSuccess: () => { void client.invalidateQueries({ queryKey: ["onboarding", userId] }); },
    onError: () => toast.error("La préférence n’a pas été enregistrée."),
  });
  const upload = useMutation({
    mutationFn: async (selected: File) => {
      const ext = selected.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
      const filePath = `${userId}/${crypto.randomUUID()}.${ext}`;
      const storage = getSupabase().storage.from("proofs");
      const stored = await storage.upload(filePath, selected, { contentType: selected.type, upsert: false });
      if (stored.error) throw new Error("Envoi vers le stockage impossible : " + stored.error.message);
      try {
        return await registerUpload({ data: {
          filePath,
          originalName: selected.name,
          mimeType: selected.type as "image/jpeg" | "image/png" | "image/webp" | "video/mp4" | "video/webm" | "video/quicktime",
          sizeBytes: selected.size,
        } });
      } catch (error) {
        await storage.remove([filePath]);
        throw error;
      }
    },
    onSuccess: () => {
      setFile(null);
      setPreview("");
      setSubmitted(true);
      void client.invalidateQueries({ queryKey: ["onboarding", userId] });
      void client.invalidateQueries({ queryKey: ["game-access", userId] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "L’import a échoué."),
  });

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const latest = query.data?.proofs[0];
  const pending = latest?.status === "pending";
  const approved = latest?.status === "approved";
  const rejected = latest?.status === "rejected";

  if (query.isPending) {
    return <section className="panel proof-status-page" role="status"><span className="proof-status-icon"><Clock3 size={28}/></span><h2>Chargement de votre dossier</h2><p>Les liens partenaires et les codes restent disponibles pendant cette vérification.</p></section>;
  }
  if (query.isError) {
    return <section className="panel proof-status-page"><h2>Votre dossier ne peut pas être chargé.</h2><p>Réessayez pour afficher l’état de votre preuve.</p><button type="button" className="secondary-button" onClick={() => void query.refetch()}>Réessayer</button></section>;
  }

  if (submitted || (pending && !file)) {
    return <section className="panel proof-status-page" aria-live="polite">
      <span className="proof-status-icon"><Clock3 size={30}/></span>
      <span className="section-kicker">DOSSIER DE VÉRIFICATION</span>
      <h2>Votre demande est en cours de traitement.</h2>
      <p>Votre photo ou vidéo a bien été reçue. Notre équipe vérifie les informations. Vous pourrez retrouver le résultat dans cet espace.</p>
      {latest?.preview_error && <p className="form-error">Aperçu indisponible : {latest.preview_error}</p>}
      {latest?.preview_url && (latest.mime_type?.startsWith("video/") ? <video className="proof-media-preview" src={latest.preview_url} controls playsInline preload="metadata"/> : latest.mime_type?.startsWith("image/") ? <img className="proof-media-preview" src={latest.preview_url} alt="Votre preuve envoyée"/> : null)}
      <div className="proof-status-line"><span>Statut</span><strong>En attente de vérification</strong></div>
      <small>Vous n’avez rien d’autre à envoyer pour le moment.</small>
    </section>;
  }

  return <>
    <section className="panel upload-panel proof-upload-card">
      <div className="partner-card-head">
        <span className="partner-icon"><Upload size={22}/></span>
        <div><span className="section-kicker">DERNIÈRE ÉTAPE</span><h2>Envoyer votre preuve</h2></div>
      </div>
      <p>Choisissez une photo ou une vidéo qui montre les étapes demandées. Vérifiez que les informations sont lisibles et masquez vos données privées.</p>
      <div className="profile-platforms">
        <button type="button" className="platform-choice" aria-pressed={query.data?.profile?.preferred_platform === "1Win"} disabled={platform.isPending} onClick={() => platform.mutate({ data: { platform: "1Win" } })}>
          <PlatformLogo name="1Win" size="sm"/>
        </button>
      </div>
      <div className="upload-drop proof-drop">
        <label htmlFor="proof-file" className="secondary-button"><Upload size={18}/>{file ? "Changer le fichier" : "Choisir une photo ou une vidéo"}</label>
        <input id="proof-file" aria-label="Photo ou vidéo de preuve" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" hidden disabled={upload.isPending} onChange={e => {
          const selected = e.target.files?.[0] ?? null;
          if (selected) {
            const invalid = validateProofMeta(selected);
            if (invalid) { setError(invalid); setFile(null); }
            else { setError(""); setFile(selected); setSubmitted(false); }
          }
          e.target.value = "";
        }}/>
        <p>Photo JPG, PNG, WebP ou vidéo MP4, WebM, MOV · 50 Mo maximum.</p>
      </div>
      {file && <div className="proof-preview-card">
        {file.type.startsWith("video/") ? <video className="proof-media-preview" src={preview} controls playsInline preload="metadata"/> : <img className="proof-media-preview" src={preview} alt="Aperçu de la photo sélectionnée"/>}
        <div className="proof-preview-meta"><span>{file.type.startsWith("video/") ? <Video size={16}/> : <ImageIcon size={16}/>} {file.name}</span><button type="button" className="text-link" disabled={upload.isPending} onClick={() => setFile(null)}>Retirer</button></div>
      </div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary-button auth-submit" disabled={!file || upload.isPending} onClick={() => {
        if (!file) return;
        setError("");
        upload.mutate(file);
      }}>{upload.isPending ? "Envoi de votre preuve…" : "Envoyer pour vérification"} <CheckCircle2 size={17}/></button>
      <div className="notice"><ShieldCheck size={17}/><p>Votre preuve reste privée. Son envoi ne signifie pas encore que votre inscription est approuvée.</p></div>
    </section>
    {rejected && <section className="notice proof-review-notice"><p><strong>Preuve refusée.</strong> Consultez le motif communiqué par l’équipe, puis envoyez une nouvelle preuve.</p></section>}
    {approved && <section className="notice approval-notice"><ShieldCheck size={18}/><p><strong>Votre inscription a été approuvée.</strong> Votre accès est maintenant ouvert.</p></section>}
    {query.data.notifications?.map((notification: { id: string; title: string; body: string; created_at: string }) => <section className="notice proof-review-notice" key={notification.id} aria-live="polite"><div><strong>{notification.title}</strong><p>{notification.body}</p><small>{new Date(notification.created_at).toLocaleString("fr-FR")}</small></div></section>)}
    {query.data?.proofs?.length ? <section className="panel proof-history"><h3>Historique de vérification</h3>{query.data.proofs.slice(0,3).map(p => <div className="proof-item" key={p.id}><span>{p.original_name}<small> · {new Date(p.created_at).toLocaleDateString("fr-FR")}</small></span><span className="status-badge">{p.status === "approved" ? "Approuvée" : p.status === "rejected" ? "Refusée" : "En traitement"}</span></div>)}</section> : null}
  </>;
}
