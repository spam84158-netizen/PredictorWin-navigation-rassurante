import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, RefreshCw, ShieldCheck, XCircle, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Layout } from "@/components/predictorwin/layout";
import { getAdminProofQueue, reviewProof, getAdminUsers, setAccountBan, publishAdminNotification } from "@/lib/admin.functions";
import { pageHead } from "@/lib/predictorwin";
import { useAccount } from "@/hooks/use-account";
import { isPredictorWinAdmin } from "@/lib/admin-access";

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
  const [banReason, setBanReason] = useState("");
  const banMutation = useMutation({ mutationFn: banUser, onSuccess: () => { toast.success("Statut du compte mis à jour"); void usersQuery.refetch(); }, onError: (error) => toast.error(error instanceof Error ? error.message : "Action impossible.") });
  const noticeMutation = useMutation({ mutationFn: publish, onSuccess: () => { toast.success("Notification publiée"); setNoticeTitle(""); setNoticeBody(""); setNoticeImage(""); }, onError: (error) => toast.error(error instanceof Error ? error.message : "Publication impossible.") });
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
    <div className="page-title"><div className="eyebrow"><ShieldCheck size={15}/> ESPACE ADMINISTRATEUR</div><h1>Demandes de vérification.</h1><p>Consultez les preuves envoyées, puis approuvez ou refusez chaque dossier. Une décision met à jour l’accès du membre.</p></div>
    <button className="secondary-button" onClick={() => void query.refetch()} disabled={query.isFetching}><RefreshCw size={16}/> {query.isFetching ? "Actualisation…" : "Actualiser la file"}</button>
    {query.isPending ? <p role="status">Chargement des demandes…</p> : query.isError ? <div className="panel"><h2>La file ne peut pas être chargée.</h2><p>Vérifiez la configuration serveur de l’administration, puis réessayez. Aucun dossier n’a été modifié.</p><button className="primary-button" onClick={() => void query.refetch()}>Réessayer</button></div> : <div className="admin-proof-list">{query.data.proofs.length === 0 ? <div className="panel"><h2>Aucune demande en attente.</h2><p>Les nouvelles preuves apparaîtront ici automatiquement.</p></div> : query.data.proofs.map((proof) => <article className="panel admin-proof-card" key={proof.id}>
      <div className="admin-proof-meta"><strong>{proof.original_name}</strong><span className="status-badge">{proof.status === "approved" ? "Approuvée" : proof.status === "rejected" ? "Refusée" : "En attente"}</span></div>
      <p>Compte : {proof.user_email}</p><p>Identifiant : {proof.user_id}</p><p>{new Date(proof.created_at).toLocaleString("fr-FR")} · {proof.video_url ? "Lien vidéo externe" : `${(proof.size_bytes / 1024 / 1024).toFixed(2)} Mo`}</p>
      {proof.video_url && <a className="secondary-button" href={proof.video_url} target="_blank" rel="noopener noreferrer">Ouvrir le lien vidéo pour vérification</a>}
      {proof.preview_url && (proof.mime_type.startsWith("image/") ? <a href={proof.preview_url} target="_blank" rel="noreferrer"><img className="admin-proof-preview" src={proof.preview_url} alt={`Preuve ${proof.original_name}`}/></a> : <video className="admin-proof-preview" controls src={proof.preview_url} />)}
      {proof.status === "pending" && <div className="admin-proof-actions"><button className="primary-button" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { proofId: proof.id, status: "approved" } })}><CheckCircle2 size={16}/> Approuver</button><button className="secondary-button" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { proofId: proof.id, status: "rejected" } })}><XCircle size={16}/> Refuser</button></div>}
    </article>)}</div>}
    <section className="panel admin-tools-section">
      <div className="admin-tools-heading"><div><span className="section-kicker">COMMUNICATION</span><h2>Envoyer une notification</h2><p>La notification sera visible dans les espaces des membres connectés.</p></div></div>
      <form className="admin-notice-form" onSubmit={(event) => { event.preventDefault(); noticeMutation.mutate({ data: { title: noticeTitle, body: noticeBody, imageUrl: noticeImage } }); }}>
        <label>Titre<input value={noticeTitle} onChange={(event) => setNoticeTitle(event.target.value)} maxLength={120} required placeholder="Information importante" /></label>
        <label>Message<textarea value={noticeBody} onChange={(event) => setNoticeBody(event.target.value)} maxLength={2000} required rows={3} placeholder="Votre message aux membres…" /></label>
        <label>Image (lien HTTPS)<input type="url" value={noticeImage} onChange={(event) => setNoticeImage(event.target.value)} placeholder="https://…/image.jpg" /></label>
        {noticeImage.startsWith("https://") && <img className="admin-notice-image-preview" src={noticeImage} alt="Aperçu de l’image de notification" />}
        <button className="primary-button" type="submit" disabled={noticeMutation.isPending}>{noticeMutation.isPending ? "Publication…" : "Publier la notification"}</button>
      </form>
    </section>
    <section className="panel admin-tools-section">
      <div className="admin-tools-heading"><div><span className="section-kicker">COMPTES MEMBRES</span><h2>Gérer les accès</h2><p>Vous pouvez suspendre un compte ou rétablir son accès.</p></div><button className="secondary-button" type="button" onClick={() => void usersQuery.refetch()} disabled={usersQuery.isFetching}>Actualiser</button></div>
      <label className="admin-ban-reason">Motif du bannissement<input value={banReason} onChange={(event) => setBanReason(event.target.value)} maxLength={500} placeholder="Motif (facultatif)" /></label>
      {usersQuery.isPending ? <p>Chargement des comptes…</p> : usersQuery.isError ? <p className="form-error">La liste des comptes est indisponible. Vérifiez la migration 05.</p> : <div className="admin-users-list">{usersQuery.data.users.map((member: { id: string; email: string; confirmed: boolean; banned: boolean; ban_reason: string }) => <article className="admin-user-row" key={member.id}>
        <div><strong>{member.email}</strong><small>{member.confirmed ? "E-mail confirmé" : "E-mail non confirmé"} · {member.banned ? "Compte suspendu" : "Compte actif"}</small>{member.banned && member.ban_reason && <small>Motif : {member.ban_reason}</small>}</div>
        <button className={member.banned ? "primary-button" : "secondary-button"} type="button" disabled={banMutation.isPending || member.email === user?.email} onClick={() => banMutation.mutate({ data: { userId: member.id, banned: !member.banned, reason: banReason } })}>{member.banned ? "Réactiver" : "Suspendre"}</button>
      </article>)}</div>}
    </section>
  </main></Layout>;
}
