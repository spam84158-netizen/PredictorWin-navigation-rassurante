# Mises à jour Supabase PredictorWin

Les migrations initiales déjà exécutées ne doivent pas être relancées.

## À exécuter dans Supabase SQL Editor

1. Vérifier que `03_referral_gate.sql` a déjà été exécuté. S'il ne l'a pas été, l'exécuter une fois.
2. Exécuter `04_admin_access.sql` : les trois comptes administrateurs autorisés passent directement les contrôles d'accès aux moteurs.
3. Exécuter `05_admin_console.sql` : crée les tables privées de bannissement et de notifications.
4. Exécuter `06_referral_game_gate.sql` : impose cinq inscriptions confirmées pour Aviator, JetX et Instant Double, sans modifier les calculs des moteurs.

Ne pas réexécuter `01_core.sql` ni `02_supabase_auth_and_proofs.sql` sur le projet déjà configuré.

## Administrateurs autorisés

- spam84158@gmail.com
- mael91420@gmail.com
- halowedyuiiirei@gmail.com

Les mêmes adresses sont vérifiées côté serveur et dans les politiques SQL. Conserver également la variable Cloudflare `PREDICTORWIN_ADMIN_EMAILS` pour la configuration serveur.

## Notifications avec image

Dans le panneau `/admin`, l'administrateur publie un titre, un message et, facultativement, une URL d'image HTTPS déjà hébergée. Les membres connectés voient les notifications actives dans leur interface.

## Preuves

Le formulaire d'inscription et ProofPanel transfèrent maintenant les fichiers directement vers le bucket privé Storage, puis appellent une fonction serveur authentifiée qui vérifie le chemin, le type, la signature et la taille avant de créer la preuve. Cela évite de faire transiter un fichier vidéo de 50 Mo dans le corps d'une Server Function.

## Médias de l'espace IA et formation

La migration `supabase/migrations/20261229193756_predictorwin_ai_media_uploads.sql` a été appliquée au projet PredictorWin. Elle crée la table `public.ai_media_uploads`, le bucket privé `predictorwin-ai-uploads` (50 Mo, images et vidéos autorisées) et les politiques RLS propriétaire/administrateur. Ne pas recréer la table manuellement.

Le centre de formation utilise un seuil distinct de 15 inscriptions confirmées par e-mail. Le compteur provient de `predictorwin_referral_status`, qui compte les profils liés au code du parrain et dont l'adresse e-mail est confirmée. Les restrictions de cinq parrainages conservées pour certains modules de jeu ne sont pas modifiées par ce seuil de formation.

La migration `supabase/migrations/20261229194245_predictorwin_training_access_15_referrals.sql` ajoute le contrôle serveur `predictorwin_training_access()`. La page de formation utilise cette fonction pour obtenir le nombre de comptes parrainés dont l'e-mail est confirmé, le seuil de 15 et le droit d'accès ; les comptes administrateurs autorisés sont exemptés.
