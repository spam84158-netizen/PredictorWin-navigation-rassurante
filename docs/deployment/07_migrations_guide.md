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

Le formulaire d'inscription envoie maintenant le fichier par la fonction serveur authentifiée `submitProof`, au lieu d'effectuer un envoi direct depuis le navigateur vers Storage. Le serveur vérifie le type, la signature et la taille du fichier avant de créer le dossier en attente.
