import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Upload, ShieldCheck, CheckCircle2 } from "lucide-react";
import { getOnboarding, savePlatform, submitProof } from "@/lib/onboarding.functions";
import { validateProofMeta } from "@/lib/proof-validation";
import { toast } from "sonner";
import { PlatformLogo } from "./logos";
export function ProofPanel({ userId }: { userId: string }) {
  const client = useQueryClient();
  const get = useServerFn(getOnboarding);
  const save = useServerFn(savePlatform);
  const submit = useServerFn(submitProof);
  const query = useQuery({ queryKey: ["onboarding", userId], queryFn: () => get(), refetchInterval: 20000 });
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const platform = useMutation({
    mutationFn: save,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["onboarding", userId] });
      toast.success("Préférence enregistrée");
    },
    onError: () => toast.error("La préférence n’a pas été enregistrée."),
  });
  const upload = useMutation({
    mutationFn: submit,
    onSuccess: () => {
      setFiles([]);
      setVideoUrl("");
      void client.invalidateQueries({ queryKey: ["onboarding", userId] });
      void client.invalidateQueries({ queryKey: ["game-access", userId] });
      toast.success("Preuve reçue, en attente de validation.");
    },
    onError: (e) => setError(e instanceof Error ? e.message : "L’import a échoué."),
  });
  return (
    <>
      {query.data?.proofs.length && query.data.proofs.filter(p => p.created_at === query.data?.proofs[0]?.created_at).every((proof) => proof.status === "approved") ? <div className="notice approval-notice"><ShieldCheck size={18}/><p><strong>Votre inscription a été approuvée.</strong> Votre accès aux modules est maintenant ouvert.</p></div> : null}
      <section className="panel upload-panel">
        <h2>Plateforme partenaire : 1win</h2>
        <p>Ce parcours d’inscription et de vérification concerne 1win.</p>
        <div className="profile-platforms">
          <button type="button" className="platform-choice" aria-pressed={query.data?.profile?.preferred_platform === "1Win"} disabled={platform.isPending} onClick={() => platform.mutate({ data: { platform: "1Win" } })}>
            <PlatformLogo name="1Win" size="sm" />
          </button>
        </div>
        {query.isError && (
          <p role="alert">
            Vos préférences n’ont pas pu être chargées.{" "}
            <button onClick={() => void query.refetch()}>Réessayer</button>
          </p>
        )}
      </section>
      <section className="panel upload-panel">
        <h2>
          <Upload size={21} />
          03. Importer votre preuve
        </h2>
        <p>
          Importez toutes les preuves utiles : inscription 1win, code promotionnel utilisé et rechargement.
          Vous pouvez sélectionner plusieurs photos ou vidéos en une seule fois. Masquez vos mots de passe,
          coordonnées bancaires et autres informations confidentielles.
        </p>
        <div className="upload-drop">
          <label htmlFor="proof-file" className="secondary-button">
            <Upload size={18} />
            {files.length ? "Ajouter ou remplacer les fichiers" : "Choisir plusieurs photos ou vidéos"}
          </label>
          <input
            id="proof-file"
            aria-label="Photo ou vidéo de preuve"
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
            multiple
            hidden
            disabled={upload.isPending}
            onChange={(e) => {
              const selected = Array.from(e.target.files ?? []);
              const invalid = selected.map((f) => validateProofMeta(f)).find(Boolean);
              if (invalid) { setError(invalid); setFiles([]); }
              else if (selected.length) {
                setFiles((current) => {
                  const next = [...current, ...selected].slice(0, 10);
                  if (next.reduce((total, file) => total + file.size, 0) > 100 * 1024 * 1024) { setError("La taille totale des preuves doit rester sous 100 Mo."); return current; }
                  setError(""); return next;
                });
              }
              e.target.value = "";
            }}
          />
          <p>JPG, PNG, WebP, MP4, WebM, MOV · 50 Mo maximum par fichier · 10 fichiers maximum · 100 Mo au total</p>
          {files.length > 0 && (
            <div className="proof-selected-list">
              {files.map((f, i) => <div className="proof-item" key={`${f.name}-${f.size}-${i}`}><span>{f.name}<small> · {(f.size / 1024 / 1024).toFixed(2)} Mo</small></span><button type="button" className="text-link" disabled={upload.isPending} onClick={() => setFiles((current) => current.filter((_, n) => n !== i))}>Retirer</button></div>)}
            </div>
          )}
        </div>
        <div className="video-link-field"><label htmlFor="proof-video-url">Impossible d’envoyer la vidéo ? Collez son lien ici.</label><input id="proof-video-url" type="url" placeholder="https://…" maxLength={2048} value={videoUrl} disabled={upload.isPending} onChange={e => setVideoUrl(e.target.value)}/><small>Lien HTTPS vers votre vidéo complète. Donnez l’accès à l’administrateur sur le service choisi ; ne publiez pas vos informations personnelles.</small></div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button
          className="primary-button auth-submit"
          disabled={(!files.length && !videoUrl.trim()) || upload.isPending}
          onClick={() => {
            if (!files.length && !videoUrl.trim()) return;
            setError("");
            const form = new FormData();
            files.forEach((file) => form.append("files", file));
            form.append("videoUrl", videoUrl);
            upload.mutate({ data: form });
          }}
        >
          {upload.isPending ? "Import en cours…" : `Envoyer ${files.length + (videoUrl.trim() ? 1 : 0)} preuve(s) pour vérification`}
          <CheckCircle2 size={17} />
        </button>
        <div className="notice">
          <ShieldCheck size={17} />
          <p>
            Votre preuve reste privée. L’envoi ne confirme ni l’utilisation du code ni l’approbation
            de votre inscription.
          </p>
        </div>
        {query.data && query.data.proofs.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <h3>Vos dernières preuves</h3>
            {query.data.proofs.map((p) => (
              <div className="proof-item" key={p.id}>
                <span>
                  {p.original_name}
                  <small> · {new Date(p.created_at).toLocaleDateString("fr-FR")}</small>
                </span>
                <span className="status-badge">
                  {p.status === "approved"
                    ? "Approuvée"
                    : p.status === "rejected"
                      ? "Refusée"
                      : "Reçue · En attente de validation"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
