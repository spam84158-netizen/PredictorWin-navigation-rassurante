# Corrections de la refonte PredictorWin

## Parcours des jeux
- Le carrousel de l'accueil et le catalogue `/jeux` restent cliquables.
- Un clic ouvre directement le jeu choisi ; si l'utilisateur n'est pas connecté, la connexion/inscription conserve la destination.
- Les moteurs restent verrouillés tant que la dernière preuve n'est pas approuvée.
- Le statut est vérifié côté serveur et les fonctions de données des moteurs refusent aussi les comptes non approuvés.
- Une migration RLS verrouille également les tables `game_rounds` et `analysis_runs` contre les appels directs à Supabase.

## Démonstrations
- Crash (Lucky Jet, Aviator, JetX, Spaceman) : scénarios principal et sécurité, estimation statistique, délai d'analyse et étapes visuelles de calcul.
- Mines : paramètres 5×5, nombre de mines, nombre de cases, probabilité exacte de survie et avertissement clair sur l'impossibilité de connaître les cases futures.
- Towers : difficulté, étages, objectif, sortie de sécurité et probabilités exactes du modèle choisi.
- Instant Double et Gates of Olympus : saisie de résultats réellement observés, analyse de session et historique, sans prétendre prédire le prochain tirage.
- Visuels de secours distincts pour les jeux sans capture fournie.

## Médias
- Dossier `public/catalogue-media/` ajouté.
- Fichier `src/lib/catalogue-media.ts` : renseigner une URL vidéo par jeu pour afficher le lien dans son moteur.

## À appliquer lors du déploiement
1. Exécuter `supabase/migrations/202612280001_approval_gate.sql` dans Supabase SQL Editor.
2. Pour approuver/refuser une preuve, modifier `public.proofs.status` dans Supabase Table Editor (`approved`, `rejected` ou `pending`).

## Vérification
- Les fichiers TypeScript/TSX modifiés ont passé la transpilation syntaxique TypeScript.
- Le ZIP est vérifié et ne contient pas de `.env`.
- La nouvelle livraison passe le typecheck, les 20 tests applicatifs et la compilation de production.
- Vérifications navigateur : accueil, navigation Continuer, défilements et pause, connexion/inscription/récupération, contour du mot de passe et analyses aux largeurs 320, 390 et 1280 pixels.
