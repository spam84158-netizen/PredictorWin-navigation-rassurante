import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, RefreshCw, ShieldCheck, XCircle, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Layout } from "@/components/predictorwin/layout";
import { getAdminProofQueue, reviewProof } from "@/lib/admin.functions";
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
  </main></Layout>;
}
