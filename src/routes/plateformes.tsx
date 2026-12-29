import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Layout } from "@/components/predictorwin/layout";
import { PlatformLogo, PLATFORMS } from "@/components/predictorwin/logos";
import { useAccount } from "@/hooks/use-account";
import { Reveal } from "@/components/predictorwin/motion";
import { pageHead } from "@/lib/predictorwin";
export const Route = createFileRoute("/plateformes")({ head: () => pageHead("Choisir une application", "Commencez votre parcours 1win."), component: Platforms });
function Platforms() { const { user, loading } = useAccount(); return <Layout><main className="content-page"><div className="page-title"><span className="eyebrow">01 / VOTRE APPLICATION</span><h1>Choisissez votre univers.</h1><p>Seule 1win est disponible pour le parcours partenaire. Les autres applications arrivent plus tard.</p></div>{loading ? <p role="status">Vérification de votre connexion…</p> : !user ? <section className="panel"><h2>Connectez-vous pour continuer.</h2><Link to="/connexion" search={{ returnTo: "/plateformes" }} className="primary-button">Se connecter <ArrowRight size={17}/></Link></section> : <div className="platform-selection">{PLATFORMS.map((platform, index) => <Reveal key={platform} delay={index*80}>{platform === "1Win" ? <Link className="platform-tile available" to="/inscription"><PlatformLogo name={platform} size="lg"/><span className="status-badge">Disponible</span><strong>Continuer avec 1win <ArrowRight size={20}/></strong></Link> : <button className="platform-tile unavailable" type="button" disabled><PlatformLogo name={platform} size="lg"/><span><LockKeyhole size={15}/> Indisponible</span></button>}</Reveal>)}</div>}</main></Layout>; }
