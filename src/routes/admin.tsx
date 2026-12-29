import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, RefreshCw, ShieldCheck, XCircle, LockKeyhole, Users, Bell, FileImage, ClipboardCheck } from "lucide-react";
import { toast } from "sonner";
import { Layout } from "@/components/predictorwin/layout";
import { getAdminProofQueue, reviewProof, getAdminUsers, setAccountBan, publishAdminNotification } from "@/lib/admin.functions";
import { getAdminAiMedia, reviewAiMedia } from "@/lib/ai-media.functions";
import { pageHead } from "@/lib/predictorwin";
import { useAccount } from "@/hooks/use-account";
import { isPredictorWinAdmin } from "@/lib/admin-access";
import { getSupabase } from "@/integrations/supabase/direct-client";

export const Route = createFileRoute("/admin")({
  head: () => pageHead("Administration des preuves", "Espace privé de vérification des preuves PredictorWin."),
  component: AdminPage,
});

function AdminPage() {
  const { user, loading } = useAccount();
  const isAdmin = isPredictorWinAdmin(user?.email);
  const client = useQueryClient();
  const load = useServerFn(getAdminProofQueue);
  const review = useServerFn(reviewProof);
  const readUsers = useServerFn(getAdminUsers);
  const banUser = useServerFn(setAccountBan);
  const publish = useServerFn(publishAdminNotification);
  const usersQuery = useQuery({ queryKey: ["admin-users"], queryFn: () => readUsers(), enabled: Boolean(user && isAdmin && !loading), retry: false });
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [noticeImage, setNoticeImage] = useState("");
  const [noticeFile, setNoticeFile] = useState<File | null>(null);
  const [activeTab, setActiveTab] = useState<"proofs" | "members" | "notifications" | "media">("proofs");
  const readAiMedia = useServerFn(getAdminAiMedia);
  const reviewMedia = useServerFn(reviewAiMedia);
  const aiMediaQuery = useQuery({ queryKey: ["admin-ai-media"], queryFn: () => readAiMedia(), enabled: Boolean(user && isAdmin && !loading), retry: false });
  const mediaMutation = useMutation({ mutationFn: reviewMedia, onSuccess: () => { toast.success("Statut du fichier mis à jour"); void aiMediaQuery.refetch(); }, onError: (error) => toast.error(error instanceof Error ? error.message : "Action impossible.") });
  const [banReason, setBanReason] = useState("");
  const banMutation = useMutation({ mutationFn: banUser, onSuccess: () => { toast.success("Statut du compte mis à jour"); void usersQuery.refetch(); }, onError: (error) => toast.error(error instanceof Error ? error.message : "Action impossible.") });
  const noticeMutation = useMutation({ mutationFn: async () => {
    let imageUrl = noticeImage.trim();
    if (noticeFile) {
      const allowed = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime"];
      if (!allowed.includes(noticeFile.type)) throw new Error("Format de fichier non pris en charge.");
      if (noticeFile.size > 50 * 1024 * 1024) throw new Error("Le fichier dépasse 50 Mo.");
      const ext = noticeFile.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").toLowerCase() || (noticeFile.type.startsWith("video/") ? "mp4" : "jpg");
      const path = `notifications/${crypto.randomUUID()}.${ext}`;
      const { error } = await getSupabase().storage.from("predictorwin-admin-media").upload(path, noticeFile, { upsert: false, contentType: noticeFile.type });
      if (error) throw new Error("Envoi du média impossible : " + error.message);
      imageUrl = getSupabase().storage.from("predictorwin-admin-media").getPublicUrl(path).data.publicUrl;
    }
    return publish({ data: { title: noticeTitle, body: noticeBody, imageUrl } });
  }, onSuccess: () => { toast.success("Notification publiée"); setNoticeTitle(""); setNoticeBody(""); setNoticeImage(""); setNoticeFile(null); }, onError: (error) => toast.error(error instanceof Error ? error.message : "Publication impossible.") });
  const query = useQuery({
    queryKey: ["admin-proof-queue"],
    queryFn: () => load(),
    enabled: Boolean(user && isAdmin && !loading),
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: review,
    onSuccess: (result) => {
      toast.success(result.status === "approved" ? "Preuve approuvée" : "Preuve refusée");
      void client.invalidateQueries({ queryKey: ["admin-proof-queue"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Action impossible."),
  });

  if (loading) {
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><h1>Vérification de la session…</h1><p>Chargement de votre espace sécurisé.</p></div></main></Layout>;
  }
  if (!user || !isAdmin) {
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon"><LockKeyhole /></span><span className="section-kicker">ESPACE PRIVÉ</span><h1>Accès réservé.</h1><p>Connectez-vous avec une adresse administrateur autorisée pour ouvrir cet espace.</p></div></main></Layout>;
  }

  return <Layout><main className="content-page admin-page">
    <div className="page-title"><div className="eyebrow"><ShieldCheck size={15}/> ESPACE ADMINISTRATEUR</div><h1>Tableau de contrôle.</h1><p>Gérez les preuves, les comptes et les communications depuis un seul espace sécurisé.</p></div>
    <nav className="admin-tabs" aria-label="Sections administrateur">
      <button type="button" aria-pressed={activeTab === "proofs"} onClick={() => setActiveTab("proofs")}><ClipboardCheck size={16}/> Preuves</button>
      <button type="button" aria-pressed={activeTab === "members"} onClick={() => setActiveTab("members")}><Users size={16}/> Membres</button>
      <button type="button" aria-pressed={activeTab === "media"} onClick={() => setActiveTab("media")}><FileImage size={16}/> Médias IA</button>
      <button type="button" aria-pressed={activeTab === "notifications"} onClick={() => setActiveTab("notifications")}><Bell size={16}/> Notifications</button>
    </nav>
    {activeTab === "proofs" && <>
    <button className="secondary-button" onClick={() => void query.refetch()} disabled={query.isFetching}><RefreshCw size={16}/> {query.isFetching ? "Actualisation…" : "Actualiser la file"}</button>
    {query.isPending ? <p role="status">Chargement des demandes…</p> : query.isError ? <div className="panel"><h2>La file ne peut pas être chargée.</h2><p>Vérifiez la configuration serveur de l’administration, puis réessayez. Aucun dossier n’a été modifié.</p><button className="primary-button" onClick={() => void query.refetch()}>Réessayer</button></div> : <div className="admin-proof-list">{query.data.proofs.length === 0 ? <div className="panel"><h2>Aucune demande en attente.</h2><p>Les nouvelles preuves apparaîtront ici automatiquement.</p></div> : query.data.proofs.map((proof) => <article className="panel admin-proof-card" key={proof.id}>
      <div className="admin-proof-meta"><strong>{proof.original_name}</strong><span className="status-badge">{proof.status === "approved" ? "Approuvée" : proof.status === "rejected" ? "Refusée" : "En attente"}</span></div>
      <p>Compte : {proof.user_email}</p><p>Identifiant : {proof.user_id}</p><p>{new Date(proof.created_at).toLocaleString("fr-FR")} · {proof.video_url ? "Lien vidéo externe" : `${(proof.size_bytes / 1024 / 1024).toFixed(2)} Mo`}</p>
      {proof.preview_error && <p className="form-error">Aperçu de la preuve indisponible : {proof.preview_error}</p>}
      {proof.video_url && <a className="secondary-button" href={proof.video_url} target="_blank" rel="noopener noreferrer">Ouvrir le lien vidéo pour vérification</a>}
      {proof.preview_url && (proof.mime_type.startsWith("image/") ? <a href={proof.preview_url} target="_blank" rel="noreferrer"><img className="admin-proof-preview" src={proof.preview_url} alt={`Preuve ${proof.original_name}`}/></a> : <video className="admin-proof-preview" controls src={proof.preview_url} />)}
      {proof.status === "pending" && <div className="admin-proof-actions"><button className="primary-button" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { proofId: proof.id, status: "approved" } })}><CheckCircle2 size={16}/> Approuver</button><button className="secondary-button" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { proofId: proof.id, status: "rejected" } })}><XCircle size={16}/> Refuser</button></div>}
    </article>)}</div>}
    </>}
    {activeTab === "media" && <section className="admin-tools-section">
      <div className="admin-tools-heading"><div><span className="section-kicker">ESPACE IA</span><h2>Fichiers envoyés par les utilisateurs</h2><p>Images et vidéos stockées en privé, avec aperçu et accès au fichier original.</p></div><button className="secondary-button" type="button" onClick={() => void aiMediaQuery.refetch()} disabled={aiMediaQuery.isFetching}>Actualiser</button></div>
      {aiMediaQuery.data?.senders?.length ? <div className="panel ai-senders-summary"><strong>Utilisateurs ayant envoyé des fichiers · {aiMediaQuery.data.senders.length}</strong><div>{aiMediaQuery.data.senders.map((sender: { userId: string; email: string; fileCount: number; lastSentAt: string }) => <span key={sender.userId}>{sender.email} · {sender.fileCount} fichier(s) · {sender.userId.slice(0,8)}</span>)}</div></div> : null}
      {aiMediaQuery.isPending ? <p>Chargement des médias…</p> : aiMediaQuery.isError ? <p className="form-error">Impossible de charger les médias IA.</p> : !aiMediaQuery.data.items.length ? <div className="panel"><p>Aucun fichier envoyé dans l'espace IA.</p></div> : <div className="admin-proof-list">{aiMediaQuery.data.items.map((item: { id: string; user_id: string; userEmail: string; original_name: string; mime_type: string; size_bytes: number; prompt: string; status: string; admin_note: string; created_at: string; previewUrl: string | null; previewError?: string | null }) => <article className="panel admin-proof-card" key={item.id}>
        <div className="admin-proof-meta"><strong>{item.original_name}</strong><span className="status-badge">{item.status === "reviewed" ? "Consulté" : item.status === "rejected" ? "Refusé" : "En attente"}</span></div>
        <p>Compte : {item.userEmail}</p><p>Identifiant : {item.user_id}</p><p>{new Date(item.created_at).toLocaleString("fr-FR")} · {item.mime_type} · {(item.size_bytes / 1024 / 1024).toFixed(2)} Mo</p>
        {item.prompt && <p>Demande : {item.prompt}</p>}
        {item.previewError && <p className="form-error">Aperçu indisponible : {item.previewError}</p>}
        {item.previewUrl && (item.mime_type.startsWith("video/") ? <video className="admin-proof-preview" controls playsInline preload="metadata" src={item.previewUrl}/> : <a href={item.previewUrl} target="_blank" rel="noreferrer"><img className="admin-proof-preview" src={item.previewUrl} alt={item.original_name}/></a>)}
        {item.previewUrl && <a className="secondary-button" href={item.previewUrl} target="_blank" rel="noreferrer" download={item.original_name}>Ouvrir / télécharger l'original</a>}
        {item.admin_note && <p>Note admin : {item.admin_note}</p>}
        {item.status === "pending" && <div className="admin-proof-actions"><button className="primary-button" disabled={mediaMutation.isPending} onClick={() => mediaMutation.mutate({ data: { id: item.id, status: "reviewed", note: "" } })}>Marquer comme consulté</button><button className="secondary-button" disabled={mediaMutation.isPending} onClick={() => mediaMutation.mutate({ data: { id: item.id, status: "rejected", note: "Fichier refusé par l'administration." } })}>Refuser</button></div>}
      </article>)}</div>}
    </section>}
    {activeTab === "notifications" && <section className="panel admin-tools-section">
      <div className="admin-tools-heading"><div><span className="section-kicker">COMMUNICATION</span><h2>Envoyer une notification</h2><p>Publiez un message avec une photo ou une vidéo, comme dans Free Gain.</p></div></div>
      <form className="admin-notice-form" onSubmit={(event) => { event.preventDefault(); noticeMutation.mutate(); }}>
        <label>Titre<input value={noticeTitle} onChange={(event) => setNoticeTitle(event.target.value)} maxLength={120} required placeholder="Information importante" /></label>
        <label>Message<textarea value={noticeBody} onChange={(event) => setNoticeBody(event.target.value)} maxLength={2000} required rows={3} placeholder="Votre message aux membres…" /></label>
        <label>Photo ou vidéo<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={(event) => setNoticeFile(event.currentTarget.files?.[0] ?? null)} /></label>
        {noticeFile && <p>{noticeFile.name} · {(noticeFile.size / 1024 / 1024).toFixed(2)} Mo</p>}
        <label>Ou lien HTTPS (facultatif)<input type="url" value={noticeImage} onChange={(event) => setNoticeImage(event.target.value)} placeholder="https://…/image.jpg" /></label>
        {noticeImage.startsWith("https://") && <img className="admin-notice-image-preview" src={noticeImage} alt="Aperçu de l’image de notification" />}
        <button className="primary-button" type="submit" disabled={noticeMutation.isPending}>{noticeMutation.isPending ? "Publication…" : "Publier la notification"}</button>
      </form>
    </section>}
    {activeTab === "members" && <section className="panel admin-tools-section">
      <div className="admin-tools-heading"><div><span className="section-kicker">COMPTES MEMBRES</span><h2>Gérer les accès</h2><p>Vous pouvez suspendre un compte ou rétablir son accès.</p></div><button className="secondary-button" type="button" onClick={() => void usersQuery.refetch()} disabled={usersQuery.isFetching}>Actualiser</button></div>
      <label className="admin-ban-reason">Motif du bannissement<input value={banReason} onChange={(event) => setBanReason(event.target.value)} maxLength={500} placeholder="Motif (facultatif)" /></label>
      {usersQuery.isPending ? <p>Chargement des comptes…</p> : usersQuery.isError ? <p className="form-error">La liste des comptes est indisponible. Vérifiez la migration 05.</p> : <div className="admin-users-list">{usersQuery.data.users.map((member: { id: string; email: string; confirmed: boolean; banned: boolean; ban_reason: string }) => <article className="admin-user-row" key={member.id}>
        <div><strong>{member.email}</strong><small>{member.confirmed ? "E-mail confirmé" : "E-mail non confirmé"} · {member.banned ? "Compte suspendu" : "Compte actif"}</small>{member.banned && member.ban_reason && <small>Motif : {member.ban_reason}</small>}</div>
        <button className={member.banned ? "primary-button" : "secondary-button"} type="button" disabled={banMutation.isPending || member.email === user?.email} onClick={() => banMutation.mutate({ data: { userId: member.id, banned: !member.banned, reason: banReason } })}>{member.banned ? "Réactiver" : "Suspendre"}</button>
      </article>)}</div>}
    </section>}
  </main></Layout>;
}
