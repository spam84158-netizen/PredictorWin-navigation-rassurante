# Vérifications exécutées — 28 décembre 2026

## Réussies
- Contrôles de compilation après les changements : build OK.
- `bun run test --maxWorkers=2` : 2 fichiers, 4 tests réussis. Route d’accueil ; formats photo/vidéo autorisés ; fichiers vides/trop grands/non autorisés ; signature PNG et faux fichier HTML.
- Navigateur Chromium 1280 × 1800 : accueil, navigation vers connexion, bouton Google visible, email/mot de passe et affichage du mot de passe, formulaire d’inscription, copie du code 1w_30803, destination du lien partenaire principal, accès au guide écrit.
- Chromium 390 × 844 : accueil sans débordement horizontal, menu ouvrir/fermer ; page d’import sans débordement.
- Compte temporaire (pas le compte du propriétaire) : préférence Melbet enregistrée et conservée après rechargement, import PNG avec aperçu, statut en attente conservé après rechargement, import vidéo MP4 sur écran mobile, déconnexion vers la connexion.
- Contrôles API : preuves invisibles aux visiteurs anonymes, autres profils invisibles, tentative d’auto-approbation sans modification du statut, fichier privé non accessible par une URL publique anonyme, preuve avec un chemin sans fichier possédé rejetée.
- Linter Lovable Cloud : aucun problème signalé.

## Non vérifiées
- Connexion Google interactive avec un véritable compte Google.
- Livraison des emails, confirmation email et récupération via un email réel.
- Performances sur un appareil Android physique et sous connexion lente.
- Analyse des médias par antivirus : non implémentée. Seuls type autorisé, limite de taille et en-tête du fichier sont contrôlés.
- Approbation des preuves par un administrateur : hors périmètre, aucune approbation automatique.
- Notifications email de preuve : non configurées.
- Publication et domaines personnalisés : non vérifiés.

Aucune précision prédictive ou résultat de jeu n’a été affiché ou fabriqué. Les médias de tests sont synthétiques ou issus des visuels de référence, sans données personnelles.
