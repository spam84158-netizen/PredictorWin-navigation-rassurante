# Cahier de correction global — PredictorWin

## Mission
Auditer puis remettre en cohérence l’interface mobile et les parcours de PredictorWin. Corriger les causes réelles, pas seulement les textes. Le rendu de référence est la page Guide actuelle : hiérarchie claire, sections distinctes, cartes soignées, orange PredictorWin, fond sombre, espacements réguliers et adaptation Android.

## Règles non négociables
- Ne pas modifier les algorithmes, les calculs, les dépendances ni les contrats du moteur Python. Le conserver branché et fonctionnel ; corriger uniquement son intégration si un défaut est prouvé.
- Ne pas remplacer une fonction réelle par une simulation.
- Ne pas supprimer de fonctions existantes sans preuve de nécessité.
- Ne jamais exposer de secrets côté navigateur ou dans Git.
- Ne pas appliquer une migration destructive. Vérifier le schéma et les politiques avant toute migration.
- Ne déclarer une fonction terminée qu'après tests pertinents et vérification de la version publiée.
- Ne pas mélanger les droits d'administration avec les restrictions ordinaires.

## 1. Parcours et verrou global après preuve
1. L'utilisateur ouvre « Inscription » depuis le menu principal et retrouve les liens partenaires, les codes promo et les consignes.
2. Après les démarches externes, il revient et appuie sur « C'est fait — envoyer ma preuve ».
3. Il arrive sur un formulaire unique d'import de photo ou vidéo. Vérifier taille, type MIME, aperçu, upload Supabase privé et enregistrement du dossier.
4. Après confirmation serveur de l'envoi, toute l'application ordinaire est remplacée par un seul écran d'attente. Aucun accès aux autres pages, aucun menu permettant de contourner cet écran.
5. Le compte à rebours part de l'heure de création du dossier et continue après actualisation ou reconnexion. Afficher 30 minutes comme délai estimé ; à zéro, afficher « Vérification toujours en cours » tant qu'aucune décision n'est prise. Le temps écoulé ne vaut jamais approbation automatique.
6. Une approbation débloque immédiatement le compte. Un refus garde l'accès bloqué, affiche le motif et permet le nouveau dépôt selon les règles métier.
7. Ne pas afficher l'attente avant que l'envoi soit réellement confirmé. En cas d'échec, rester sur le formulaire et montrer l'erreur réelle.

## 2. Administrateurs — accès sans restriction
Les comptes administrateurs autorisés doivent être identifiés de manière fiable après connexion par e-mail ou Google. Vérifier l'identité côté serveur, pas seulement dans l'interface.
Adresses administrateur déjà définies dans le projet :
- spam84158@gmail.com
- mael91420@gmail.com
- halowedyuiiirei@gmail.com

Pour un administrateur connecté :
- accès immédiat à toutes les pages, analyses, jeux et formations ;
- aucune barrière de parrainage, de preuve ou d'attente ;
- aucune redirection forcée vers l'inscription ou l'écran d'attente ;
- accès au panneau d'administration depuis une rubrique clairement nommée « Administration » dans le menu du compte.
Un utilisateur non administrateur ne doit ni voir le lien d'administration ni pouvoir ouvrir les routes ou données administratives.

## 3. Panneau d'administration
Créer un véritable espace d'administration, cohérent avec le style de la page Guide, avec navigation interne et états explicites :
- **Demandes de preuve** : liste des dossiers en attente, identité/e-mail du compte, date, type et taille du fichier, aperçu image ou lecteur vidéo privé, ouvrir/télécharger de manière sécurisée, approuver ou refuser avec motif.
- **Notifications** : composer une notification, titre, texte, image facultative, aperçu, audience (tous ou segment autorisé), publier et consulter l'historique. Stocker l'image dans un bucket privé/public selon la politique définie, contrôler type et taille, et ne pas prétendre à l'envoi si la sauvegarde échoue.
- **Comptes** : rechercher un compte, consulter son statut et son historique utile, bannir/suspendre avec motif et durée, réactiver/restaurer un compte, journaliser chaque action et empêcher l'auto-bannissement accidentel.
- **Journal d'administration** : qui a fait quoi, quand, sur quel compte/dossier, résultat et motif.
- Les actions sensibles doivent être validées côté serveur et protégées par des rôles/RLS. Toute action doit avoir confirmation, retour de succès ou erreur et traçabilité.

## 4. Menu et visibilité des pages
- Garder un seul menu principal, sans doublons ni séparateurs flottants.
- Aligner les icônes, libellés, espacements et séparateurs ; le trait de séparation doit être immédiatement au-dessus de « Se déconnecter » et aligné sur toute la largeur utile.
- Entrée « Inscription » visible pour les utilisateurs connectés et ouvrant la page des liens et codes promo.
- La « Formation » est un espace pédagogique distinct, accessible par son entrée dédiée uniquement dans l'espace connecté ; elle ne doit pas apparaître dans le parcours de connexion/inscription non connecté.
- Le « Guide de démarrage » reste distinct de la Formation et ouvre /guide, jamais /formation.
- Les administrateurs connectés voient toutes les entrées et ne subissent pas les restrictions des utilisateurs ordinaires.
- L'administration est rangée dans le menu du compte, visible uniquement aux administrateurs.

## 5. Formation et parrainage
- Le guide d'aide reste libre et ne dépend pas du chargement du parrainage.
- La règle des cinq inscriptions confirmées s'applique à la Formation et aux accès JetX, Aviator et Instant Double pour les utilisateurs ordinaires, selon la règle métier existante.
- Les administrateurs sont exemptés.
- Ne pas bloquer les autres jeux ou pages.
- Le compteur doit être validé côté serveur et compter des comptes confirmés uniques, pas des doublons ou des comptes invalides.

## 6. Design et responsive
Prendre la page /guide comme référence visuelle. Appliquer un système commun : fond noir/anthracite, orange PredictorWin, typographie lisible, largeur de contenu maîtrisée, cartes cohérentes, rayons et bordures homogènes, boutons clairs, icônes de même taille, espaces réguliers. Vérifier petits écrans Android, menu ouvert/fermé, footer, scroll, clavier, chargement, erreur, vide et succès. Aucun écran ne doit être vide, cassé, froid ou démesuré.

## 7. Diagnostic technique obligatoire
- Identifier la cause de « Failed to fetch » sur l'upload à partir des erreurs réseau, réponses Supabase, bucket, politiques RLS, MIME, taille et configuration ; ne pas masquer l'erreur.
- Vérifier l'accès aux preuves privées côté utilisateur et administrateur.
- Vérifier les états de session, le callback Google/e-mail, la déconnexion et la protection des routes.
- Vérifier les appels réels vers le moteur Python et leurs contrats sans modifier le moteur.
- Vérifier les routes et liens entrants/sortants avant chaque changement.
- Confirmer que le déploiement cible correspond bien à l'architecture TanStack Start du projet ; ne pas supposer qu'un build statique/Worker exécute les fonctions serveur.

## 8. Ordre d'exécution et critères de validation
1. Inventorier routes, composants, fonctions serveur, migrations, RLS, stockage et déploiement.
2. Faire une matrice rôles/états : visiteur, utilisateur sans preuve, preuve en attente, preuve refusée, utilisateur approuvé, administrateur.
3. Corriger d'abord les règles d'accès communes et le parcours preuve, puis le panneau admin, puis les menus et le design global.
4. Ajouter ou adapter les tests unitaires/intégration pour chaque état et chaque rôle.
5. Exécuter lint, typecheck, tests et build. Corriger toutes les régressions.
6. Vérifier les scénarios réels sur mobile : inscription, upload, verrou global, compte à rebours, approbation, refus, notification avec image, bannissement et réactivation.
7. Vérifier le déploiement et le site public avant d'annoncer que c'est opérationnel.

## Matrice minimale d'accès
| État du compte | Accès attendu |
|---|---|
| Visiteur non connecté | Pages publiques et connexion ; pas de Formation dans le menu |
| Utilisateur connecté sans preuve en attente | Pages autorisées selon parrainage ; Inscription et Guide |
| Utilisateur avec preuve en attente | Un seul écran d'attente sur tout le site, compte à rebours 30 min |
| Utilisateur approuvé | Accès normal selon règle des cinq parrainages |
| Utilisateur refusé | Accès bloqué, motif visible, possibilité de redéposer |
| Administrateur autorisé connecté | Accès total immédiat, aucune restriction, panneau admin complet |
| Compte banni | Accès refusé selon politique, motif et procédure de réactivation |

**Livrable attendu :** application cohérente et responsive, actions administratives réellement sécurisées, parcours testé de bout en bout, moteur Python préservé, et preuve du déploiement effectif.
