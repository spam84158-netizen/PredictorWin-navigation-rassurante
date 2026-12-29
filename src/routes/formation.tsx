import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Users, LockKeyhole, BookOpen, ShieldCheck, ChevronDown, Clock3, GraduationCap } from "lucide-react";
import { useAccount } from "@/hooks/use-account";
import { getReferralStatus } from "@/lib/referral.functions";
import { SignInControl } from "@/components/predictorwin/auth-controls";
import { Layout } from "@/components/predictorwin/layout";
import { pageHead } from "@/lib/predictorwin";
import { isPredictorWinAdmin } from "@/lib/admin-access";
import { GAMES } from "@/lib/engine/games";

type Lesson = { title: string; body: string; example: string; risk: string };
const courseContent: Record<string, Lesson[]> = {
  "lucky-jet": [
    { title: "Principe du jeu Crash", body: "Le multiplicateur démarre à ×1 et augmente pendant le vol jusqu'à l'arrêt du tour. Le joueur doit encaisser avant l'arrêt pour obtenir le paiement affiché.", example: "Exemple pédagogique : 1 000 F encaissés à ×1,80 correspondent à 1 800 F de retour brut, mise comprise.", risk: "Le multiplicateur final n'est pas prévisible avec certitude. Un tour passé ne révèle pas le suivant." },
    { title: "Lire le multiplicateur", body: "Le multiplicateur est un coefficient appliqué à la mise. Il ne représente ni une heure ni une durée.", example: "15:42:08 est une heure. ×1,75 est un multiplicateur. Ces valeurs n'ont pas le même sens.", risk: "Ne confondez pas retour brut et bénéfice net." },
    { title: "Les étapes d'une manche", body: "La mise est confirmée, le vol commence, le multiplicateur évolue, puis le joueur encaisse ou le tour s'arrête.", example: "À ×2,00 sur une mise de 500 F, le retour brut affiché serait de 1 000 F si l'encaissement est confirmé.", risk: "Si le tour s'arrête avant la confirmation de l'encaissement, la mise peut être perdue." },
    { title: "Erreurs et limites", body: "Évitez de poursuivre après votre objectif, de doubler après une perte et de prendre une série passée pour une garantie.", example: "Deux arrêts rapides ne rendent pas automatiquement un grand multiplicateur plus probable au tour suivant.", risk: "Fixez une limite de temps et de perte. Aucun seuil ne garantit un gain." }
  ],
  "aviator": [
    { title: "Lire le vol et le multiplicateur", body: "Aviator est un jeu Crash : le multiplicateur évolue pendant le vol et le tour s'arrête. Il faut encaisser avant cet arrêt.", example: "Une mise de 2 000 F encaissée à ×1,25 représente 2 500 F de retour brut.", risk: "Un multiplicateur élevé n'est jamais dû après une série de petits résultats." },
    { title: "Mise, cote et heure", body: "La mise est le montant engagé ; le multiplicateur est le coefficient ; l'heure marque un instant précis.", example: "14:30:05 indique une heure, tandis que ×2,10 indique le facteur de paiement.", risk: "Une heure affichée n'est pas une prédiction du prochain résultat." },
    { title: "Déroulement d'une manche", body: "Préparez la mise, attendez le départ, suivez le multiplicateur et encaissez ou laissez le tour se terminer.", example: "Attendre de ×1,60 à ×2,40 augmente le paiement potentiel mais aussi le risque d'arrêt avant encaissement.", risk: "Une décision tardive peut transformer un gain potentiel en perte de la mise." },
    { title: "Erreurs fréquentes", body: "Ne confondez pas historique et prédiction. Une capture d'un résultat passé ne prouve rien sur le prochain tour.", example: "Une capture à ×30 prouve seulement qu'un tour a affiché ×30.", risk: "Les martingales et les seuils présentés comme infaillibles n'annulent pas le hasard." }
  ],
  "jetx": [
    { title: "Principe de JetX", body: "JetX appartient à la famille Crash : le multiplicateur évolue et le tour peut s'arrêter à tout moment.", example: "Une mise de 1 000 F encaissée à ×1,50 donne 1 500 F de retour brut si la confirmation est reçue.", risk: "L'animation ne révèle pas le moment exact de l'arrêt." },
    { title: "Comprendre les indicateurs", body: "La mise est le montant engagé, le multiplicateur est un coefficient et le retour brut correspond au montant calculé avant les éventuelles conditions.", example: "×2,20 appliqué à 500 F donne 1 100 F de retour brut.", risk: "Une cote n'est ni une heure ni une garantie de paiement." },
    { title: "Les étapes d'un tour", body: "Sélection de la mise, validation, lancement, évolution du multiplicateur, puis arrêt ou encaissement.", example: "Si l'encaissement n'est pas confirmé avant l'arrêt, le paiement n'est pas acquis.", risk: "Un délai réseau ne prolonge pas le tour." },
    { title: "Gérer les erreurs", body: "Définissez vos limites avant le départ et ne cherchez pas à récupérer une perte en augmentant la mise.", example: "Une série de cinq arrêts rapides ne permet pas de connaître le sixième.", risk: "Les résultats restent incertains et la mise peut être perdue." }
  ],
  "spaceman": [
    { title: "Comprendre le voyage", body: "Le multiplicateur progresse pendant le trajet jusqu'à l'arrêt du tour. Le joueur doit encaisser avant cet arrêt.", example: "750 F encaissés à ×2,00 représentent 1 500 F de retour brut.", risk: "La trajectoire visuelle ne révèle pas l'instant d'arrêt." },
    { title: "Lire les valeurs", body: "Le multiplicateur est un coefficient. L'heure de lancement et la durée de traitement sont des repères temporels séparés.", example: "16 h 04 min 12 s est une heure ; ×1,90 est un multiplicateur.", risk: "Ne prenez pas un horaire pour une prédiction de résultat." },
    { title: "Une manche pas à pas", body: "Choisissez la mise, confirmez-la, observez le voyage, puis encaissez ou attendez la fin.", example: "Attendre de ×1,8 à ×2,4 augmente le retour potentiel mais expose à l'arrêt avant encaissement.", risk: "Un encaissement tardif n'est pas toujours préférable." },
    { title: "Erreurs et limites", body: "Évitez de doubler la mise après une perte et de copier un seuil annoncé comme infaillible.", example: "Un seuil fixe peut parfois encaisser tôt et parfois arriver après l'arrêt.", risk: "Aucun seuil ne supprime le risque." }
  ],
  "mines": [
    { title: "Le plateau 5 × 5", body: "La version Mines de 1win présentée ici utilise un plateau de cinq rangées et cinq colonnes, soit 25 cases. Sur Mines Classic 1win, les quatre réglages proposés sont 1, 3, 5 ou 7 mines ; sélectionnez l'un de ces réglages avant la manche.", example: "Sur la version Mines Classic de 1win, les réglages proposés sont 1, 3, 5 ou 7 mines. Avec 3 mines, 22 cases sur 25 ne contiennent pas de mine au départ.", risk: "Les réglages Mines Classic vérifiés sur 1win sont 1, 3, 5 et 7. Ne proposez pas 20 ou 24 comme options de cette version." },
    { title: "Comprendre chaque case", body: "Une case sûre permet de continuer et augmente le multiplicateur. Une mine termine la manche et fait perdre la mise. Les cases voisines ne donnent pas d'indice.", example: "Avec 3 mines sur 25 cases, la probabilité théorique d'une première case sûre est 22/25, soit 88 %.", risk: "Une case bleue fermée n'est pas plus sûre qu'une autre. Les motifs et les coins ne donnent aucun avantage démontré." },
    { title: "Multiplicateur et encaissement", body: "Le multiplicateur évolue selon le nombre de mines et le nombre de cases sûres révélées. Le joueur peut encaisser avant de toucher une mine.", example: "Un retour potentiel affiché à 1 450 F sur une mise de 1 000 F est un retour brut, pas un bénéfice net de 1 450 F.", risk: "Le paiement exact dépend de la table et des règles de la version." },
    { title: "Erreurs et limites", body: "Ne prenez pas une case sûre précédente comme indice pour la manche suivante. Ne confondez pas un plateau passé avec la disposition cachée du prochain tour.", example: "Une case révélée sûre dans une partie ne renseigne pas sur une autre partie.", risk: "Sans information officielle vérifiable avant le clic, aucune capture ne permet d'identifier avec certitude une case sûre." }
  ],
  "towers": [
    { title: "Comprendre les étages", body: "Towers présente plusieurs étages. À chaque niveau, le joueur choisit une case ; une sélection sûre permet de monter, une mauvaise sélection termine la manche.", example: "Exemple pédagogique : si un étage propose 3 cases dont une seule sûre, la chance d'un choix sûr est de 1 sur 3 sous hypothèse uniforme.", risk: "Le nombre de cases et les règles précises dépendent de la version." },
    { title: "Le risque cumulé", body: "Chaque étage supplémentaire exige un nouveau choix sûr. La probabilité de réussir toute une séquence diminue à chaque étape.", example: "Trois choix indépendants ayant chacun 1 chance sur 2 donnent 1/8 de chance de réussir les trois.", risk: "Réussir un étage ne garantit pas le suivant." },
    { title: "Multiplicateur et sortie", body: "Le multiplicateur potentiel augmente avec la progression. Selon la version, un encaissement peut être proposé entre les étages.", example: "×2 sur une mise de 500 F correspond à 1 000 F de retour brut si le retrait est validé.", risk: "Vérifiez les conditions d'encaissement avant de commencer." },
    { title: "Erreurs de sélection", body: "Ne choisissez pas une colonne parce qu'elle a été sûre auparavant ou parce qu'elle forme un motif visuel.", example: "Une colonne gagnante dans une manche n'est pas une indication fiable pour la suivante.", risk: "Les choix passés ne révèlent pas la disposition cachée d'une nouvelle manche." }
  ],
  "instant-double": [
    { title: "Lire un résultat instantané", body: "Instant Double affiche un résultat rapide selon les options et les règles de la version. Consultez la légende et les conditions de paiement.", example: "Une cote de 2,00 signifie un retour brut de deux fois la mise si l'option est gagnante et validée.", risk: "Ne transposez pas les règles d'une variante à une autre." },
    { title: "Comprendre les cotes", body: "Une cote est un coefficient de paiement. Elle ne représente pas une heure, une minute ou une probabilité garantie.", example: "×2,00 et 14:30:00 sont deux informations de nature différente.", risk: "Une cote élevée peut correspondre à une probabilité plus faible." },
    { title: "Déroulement", body: "Choisissez une option, vérifiez la mise, validez et attendez le résultat. Consultez ensuite le statut de règlement.", example: "Un ticket confirmé doit afficher son résultat et le montant réellement crédité.", risk: "Ne confondez pas animation, résultat provisoire et règlement confirmé." },
    { title: "Gestion du risque", body: "Évitez de miser davantage pour récupérer une perte. Définissez une limite et vérifiez les règles de la table.", example: "Une couleur sortie plusieurs fois n'est pas automatiquement moins probable ensuite.", risk: "L'historique ne garantit pas le prochain résultat." }
  ],
  "gates-of-olympus": [
    { title: "Comprendre la machine à sous", body: "Gates of Olympus est une machine à sous à rouleaux. Les symboles, combinaisons et fonctionnalités bonus sont décrits dans la table de paiement.", example: "Une combinaison est évaluée selon la table de paiement de la version ouverte.", risk: "Les tours sont aléatoires ; les symboles visibles ne prédisent pas le prochain tour." },
    { title: "Symboles et multiplicateurs", body: "La table de paiement indique la valeur des symboles. Certains multiplicateurs ne s'appliquent que lorsqu'une fonctionnalité précise les active.", example: "Un multiplicateur ×3 appliqué à un gain admissible de 200 F donne 600 F selon les règles.", risk: "Tous les multiplicateurs affichés ne s'appliquent pas à chaque combinaison." },
    { title: "Volatilité et budget", body: "La volatilité décrit la fréquence et l'amplitude possibles des gains. Une volatilité élevée peut s'accompagner de longues périodes sans paiement.", example: "Une série de tours sans paiement ne signifie pas qu'un bonus est maintenant dû.", risk: "Le RTP est une moyenne théorique à long terme, pas un remboursement garanti sur une session." },
    { title: "Erreurs fréquentes", body: "Évitez de poursuivre un bonus, de confondre gain affiché et gain crédité, ou d'augmenter la mise après une série négative.", example: "Un bonus peut ne pas se déclencher pendant une session entière.", risk: "Fixez une limite de dépense et arrêtez-vous lorsqu'elle est atteinte." }
  ]
};

export const Route = createFileRoute("/formation")({
  head: () => pageHead("Centre de formation PredictorWin", "Cours pédagogiques par jeu : règles, étapes, multiplicateurs, exemples et risques."),
  component: Formation,
});

function Formation() {
  const [activeGame, setActiveGame] = useState("mines");
  const [activeLesson, setActiveLesson] = useState(0);
  const { user, loading } = useAccount();
  const isAdmin = isPredictorWinAdmin(user?.email);
  const readReferral = useServerFn(getReferralStatus);
  const referral = useQuery({ queryKey: ["referral-status", user?.id], queryFn: () => readReferral(), enabled: Boolean(user) && !isAdmin, refetchInterval: 20000 });

  if (loading) return <Layout><main className="content-page access-gate"><div className="access-gate-card"><Clock3/><h1>Vérification de votre accès</h1><p>Chargement de votre progression.</p></div></main></Layout>;
  if (!user) return <Layout><main className="content-page access-gate"><div className="access-gate-card"><LockKeyhole/><h1>Connectez-vous pour accéder à la formation.</h1><p>La formation complète est débloquée après 15 inscriptions confirmées grâce à votre lien personnel.</p><SignInControl className="primary-button" callbackURL="/formation">Se connecter</SignInControl></div></main></Layout>;
  if (!isAdmin && (referral.isError || !referral.data)) return <Layout><main className="content-page access-gate"><div className="access-gate-card"><h1>Progression indisponible.</h1><p>Impossible de vérifier vos inscriptions validées. Réessayez.</p><button className="primary-button" onClick={() => void referral.refetch()}>Réessayer</button></div></main></Layout>;
  if (!isAdmin && referral.data && !referral.data.unlocked) {
    const remaining = Math.max(0, 15 - referral.data.count);
    return <Layout><main className="content-page access-gate"><div className="access-gate-card"><span className="access-gate-icon"><Users/></span><span className="section-kicker">DÉBLOCAGE DE LA FORMATION</span><h1>15 inscriptions validées pour débloquer les cours.</h1><p>Vous avez {referral.data.count}/15 inscriptions confirmées. Il vous manque {remaining} personne{remaining > 1 ? "s" : ""}. Seuls les comptes ayant confirmé leur adresse e-mail sont comptés.</p><div className="referral-progress"><strong>{referral.data.count} / 15</strong><div className="referral-progress-track"><span style={{ width: Math.min(100, referral.data.count / 15 * 100) + "%" }}/></div></div><button className="primary-button" onClick={() => void navigator.clipboard.writeText(window.location.origin + "/connexion?mode=signup&ref=" + referral.data.code)}>Copier mon lien de parrainage</button><p className="referral-code">Code personnel : <strong>{referral.data.code}</strong></p></div></main></Layout>;
  }

  const selected = GAMES.find((game) => game.id === activeGame) ?? GAMES[0]!;
  const course = courseContent[selected.id] ?? [];
  const lesson = course[activeLesson];
  return <Layout><main className="content-page pw-training">
    <div className="breadcrumb"><Link to="/espace">Mon espace</Link><span>/</span>Centre de formation</div>
    <header className="page-title"><div className="eyebrow"><GraduationCap size={16}/> CENTRE DE FORMATION</div><h1>Comprendre chaque jeu.<br/>Décider en connaissance de cause.</h1><p>Des cours pédagogiques indépendants de tout moteur d’analyse : règles, fonctionnement, lecture des informations, exemples et risques.</p></header>
    <section className="panel training-access-status"><ShieldCheck size={18}/><div><strong>{isAdmin ? "Accès administrateur" : "Formation débloquée"}</strong><p>{isAdmin ? "Votre compte administrateur accède à tous les cours." : "Votre accès est confirmé par le serveur : 15 inscriptions validées."}</p></div></section>
    <section className="training-game-selector"><div className="training-section-title"><span className="section-kicker">BIBLIOTHÈQUE DES COURS</span><h2>Choisissez un jeu</h2></div><div className="training-game-grid">{GAMES.map((game) => <button type="button" key={game.id} className={activeGame === game.id ? "training-game-card is-active" : "training-game-card"} onClick={() => { setActiveGame(game.id); setActiveLesson(0); }}><span>{game.kicker}</span><strong>{game.name}</strong><small>{courseContent[game.id]?.length ?? 0} chapitres</small></button>)}</div></section>
    <section className="panel training-course">
      <div className="training-course-head"><div><span className="section-kicker">FORMATION · {selected.kicker}</span><h2>{selected.name}</h2><p>Parcours progressif · {course.length} chapitres · lecture adaptée au téléphone</p></div><BookOpen size={28}/></div>
      <div className="training-chapter-list">{course.map((item, index) => <button type="button" key={item.title} className={activeLesson === index ? "training-chapter is-active" : "training-chapter"} onClick={() => setActiveLesson(index)}><span>{String(index + 1).padStart(2,"0")}</span><strong>{item.title}</strong><ChevronDown size={16}/></button>)}</div>
      {lesson && <article className="training-lesson-content"><div className="training-lesson-meta"><span>CHAPITRE {activeLesson + 1} / {course.length}</span><span><Clock3 size={13}/> 3–5 min</span></div><h3>{lesson.title}</h3><p>{lesson.body}</p><div className="training-example"><strong>Exemple pédagogique</strong><p>{lesson.example}</p></div><div className="training-caution"><ShieldCheck size={17}/><div><strong>À retenir</strong><p>{lesson.risk}</p></div></div><div className="training-lesson-nav"><button type="button" className="secondary-button" disabled={activeLesson === 0} onClick={() => setActiveLesson((n) => Math.max(0,n-1))}>Chapitre précédent</button><button type="button" className="primary-button" disabled={activeLesson >= course.length - 1} onClick={() => setActiveLesson((n) => Math.min(course.length-1,n+1))}>Chapitre suivant</button></div></article>}
    </section>
    <p className="training-disclaimer">Les exemples sont pédagogiques et ne constituent pas des prédictions. Les résultats dépendent des règles de chaque version et du hasard. Aucun gain n’est garanti.</p>
  </main></Layout>;
}
