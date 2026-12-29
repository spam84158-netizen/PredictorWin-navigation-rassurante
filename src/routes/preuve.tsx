import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Layout } from "@/components/predictorwin/layout";
import { ProofPanel } from "@/components/predictorwin/proof-panel";
import { SignInControl } from "@/components/predictorwin/auth-controls";
import { useAccount } from "@/hooks/use-account";
import { pageHead } from "@/lib/predictorwin";

export const Route = createFileRoute("/preuve")({
  head: () => pageHead("Envoyer votre preuve", "Importez une photo ou une vidéo pour faire vérifier votre parcours partenaire."),
  component: ProofPage,
});

function ProofPage() {
  const { user, loading } = useAccount();
  return (
    <Layout>
      <main className="content-page proof-upload-page">
        <Link to="/inscription" className="text-link"><ArrowLeft size={16}/> Retour aux liens et codes promo</Link>
        {loading ? <p role="status">Chargement…</p> : user ? <ProofPanel userId={user.id} /> : (
          <section className="panel upload-panel">
            <h1>Connectez-vous pour envoyer votre preuve.</h1>
            <SignInControl className="primary-button" callbackURL="/preuve">Se connecter</SignInControl>
          </section>
        )}
      </main>
    </Layout>
  );
}
