import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BrainCircuit, Upload, Image as ImageIcon, Video, Clock3, ShieldCheck, FileCheck2 } from "lucide-react";
import { Layout } from "@/components/predictorwin/layout";
import { useAccount } from "@/hooks/use-account";
import { SignInControl } from "@/components/predictorwin/auth-controls";
import { getSupabase } from "@/integrations/supabase/direct-client";
import { validateProofMeta } from "@/lib/proof-validation";
import { getMyAiMedia, registerAiMediaUpload } from "@/lib/ai-media.functions";
import { pageHead } from "@/lib/predictorwin";
import { toast } from "sonner";

export const Route = createFileRoute("/espace-ia")({
  head: () => pageHead("Espace IA · Fichiers", "Envoyez vos captures, photos et vidéos dans un espace privé."),
  component: AiWorkspace,
});

function AiWorkspace() {
  const { user, loading } = useAccount();
  const client = useQueryClient();
  const read = useServerFn(getMyAiMedia);
  const register = useServerFn(registerAiMediaUpload);
  const [files, setFiles] = useState<File[]>([]);
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState("");
  const query = useQuery({ queryKey: ["my-ai-media", user?.id], queryFn: () => read(), enabled: Boolean(user), refetchInterval: 30000 });
  const upload = useMutation({
    mutationFn: async () => {
      if (!user || !files.length) throw new Error("Choisissez au moins un fichier.");
      const completed: string[] = [];
      for (const file of files) {
        const ext = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
        const storagePath = user.id + "/" + crypto.randomUUID() + "." + ext;
        const storage = getSupabase().storage.from("predictorwin-ai-uploads");
        const stored = await storage.upload(storagePath, file, { contentType: file.type, upsert: false });
        if (stored.error) throw new Error("Envoi impossible pour " + file.name + " : " + stored.error.message);
        try {
          const registered = await register({ data: { storagePath, originalName: file.name, mimeType: file.type as "image/jpeg" | "image/png" | "image/webp" | "video/mp4" | "video/webm" | "video/quicktime", sizeBytes: file.size, prompt } });
          completed.push(registered.id);
          setFiles((current) => current.filter((candidate) => candidate !== file));
        } catch (cause) {
          await storage.remove([storagePath]);
          throw cause;
        }
      }
      return completed;
    },
    onSuccess: (ids) => {
      setFiles([]); setPrompt(""); setError("");
      toast.success(ids.length + " fichier(s) reçu(s) et enregistré(s).");
      void client.invalidateQueries({ queryKey: ["my-ai-media", user?.id] });
    },
    onError: (cause) => { setError(cause instanceof Error ? cause.message : "L'envoi a échoué."); void client.invalidateQueries({ queryKey: ["my-ai-media", user?.id] }); },
  });

  if (loading) return <Layout><main className="content-page access-gate"><div className="access-gate-card"><Clock3/><h1>Chargement de votre espace</h1></div></main></Layout>;
  if (!user) return <Layout><main className="content-page access-gate"><div className="access-gate-card"><BrainCircuit/><h1>Connectez-vous à l'espace IA.</h1><SignInControl className="primary-button" callbackURL="/espace-ia">Se connecter</SignInControl></div></main></Layout>;

  return <Layout><main className="content-page pw-ai-workspace">
    <header className="page-title"><div className="eyebrow"><BrainCircuit size={16}/> ESPACE IA</div><h1>Envoyez vos captures<br/>et vos médias.</h1><p>Ajoutez une capture d'écran, une photo ou une vidéo avec votre demande. Les fichiers sont stockés dans un espace privé et consultables par l'équipe administratrice autorisée.</p></header>
    <section className="panel ai-upload-panel">
      <div className="ai-panel-heading"><Upload size={22}/><div><span className="section-kicker">NOUVEL ENVOI</span><h2>Joindre des fichiers</h2></div></div>
      <label className="ai-prompt-label">Que souhaitez-vous faire examiner ?<textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={2000} rows={3} placeholder="Décrivez votre question ou le contexte de la capture…"/></label>
      <label className="ai-file-picker"><input type="file" multiple disabled={upload.isPending} accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={(e) => { const picked = Array.from(e.currentTarget.files ?? []); const invalid = picked.map((file) => validateProofMeta(file)).find(Boolean); if (invalid) { setError(invalid); setFiles([]); } else if (picked.length > 10) { setError("Maximum 10 fichiers par envoi."); setFiles([]); } else { setError(""); setFiles(picked); } e.currentTarget.value = ""; }}/><ImageIcon size={19}/><span>Choisir des images ou vidéos</span><small>JPG, PNG, WebP, MP4, WebM, MOV · 50 Mo maximum par fichier · 10 fichiers maximum</small></label>
      {files.length > 0 && <div className="ai-selected-files">{files.map((file) => <div key={file.name + file.size}><span>{file.type.startsWith("video/") ? <Video size={16}/> : <ImageIcon size={16}/>} {file.name}</span><small>{(file.size / 1024 / 1024).toFixed(2)} Mo</small></div>)}</div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="button" className="primary-button" disabled={!files.length || upload.isPending} onClick={() => upload.mutate()}>{upload.isPending ? "Envoi et vérification…" : "Envoyer les fichiers"} <Upload size={16}/></button>
      <p className="ai-private-note"><ShieldCheck size={16}/> Stockage privé. Les fichiers originaux ne sont pas publiés sur le web. N'envoyez jamais de mot de passe ni de données de paiement.</p>
    </section>
    <section className="ai-history-section"><div className="training-section-title"><span className="section-kicker">VOS ENVOIS</span><h2>Historique des fichiers</h2></div>
      {query.isPending ? <p>Chargement de l'historique…</p> : query.isError ? <div><p className="form-error">Impossible de charger les fichiers enregistrés.</p><button type="button" className="secondary-button" onClick={() => void query.refetch()}>Réessayer</button></div> : !query.data.items.length ? <div className="panel"><p>Aucun fichier envoyé pour le moment.</p></div> : <div className="ai-media-grid">{query.data.items.map((item: any) => <article className="panel ai-media-card" key={item.id}>
        {item.previewUrl && (item.mime_type.startsWith("video/") ? <video src={item.previewUrl} controls playsInline preload="metadata"/> : <a href={item.previewUrl} target="_blank" rel="noreferrer"><img src={item.previewUrl} alt={item.original_name}/></a>)}
        <strong>{item.original_name}</strong>{item.previewError && <p className="form-error">Aperçu indisponible : {item.previewError}</p>}<small>{new Date(item.created_at).toLocaleString("fr-FR")} · {(item.size_bytes / 1024 / 1024).toFixed(2)} Mo</small>
        <span className="status-badge">{item.status === "reviewed" ? "Consulté" : item.status === "rejected" ? "Refusé" : "Reçu · en attente"}</span>
        {item.prompt && <p>{item.prompt}</p>}
        {item.previewUrl && <a className="text-link" href={item.previewUrl} target="_blank" rel="noreferrer" download={item.original_name}>Ouvrir le fichier original</a>}
      </article>)}</div>}
    </section>
    <p className="training-disclaimer">L'enregistrement et la consultation des fichiers sont activés. L'analyse automatique du contenu multimédia dépend d'un modèle visuel/vidéo connecté ; aucun résultat d'analyse n'est simulé ici.</p>
  </main></Layout>;
}
