# Livraison corrigée — PredictorWin

## Ce qui change
- Accueil immersif dès l’arrivée sur `/`, avec apparition animée du titre, phrases alternées, lumière diffuse, défilement des logos et des jeux.
- Bouton Continuer sous les défilements : ouvre `/connexion`.
- Logos 1win, 1xBet et Melbet issus de fichiers vectoriels de marque. Betwinner issu du logo raster, détouré sans redessiner ses lettres. Aucun badge ni cadre ajouté autour des logos.
- Images de jeux défilant sur la page sans conteneur encadré. Pause/reprise commune aux animations d’accueil, balayage tactile et suspension au survol ou au focus.
- Connexion et création de compte sans contour intérieur : seul le groupe du champ est mis en évidence. Bouton afficher/masquer séparé, champs adaptés aux téléphones.
- Suppression du décor global sur les formulaires et les analyses.
- Page Analyses centrée sur les jeux et l’historique. Méthodes disponibles à la demande, sans horloge, compteur d’actualisation ou tableau d’état décoratif.
- Tous les services, calculs, règles d’accès, migrations et parcours Supabase du projet original sont conservés.

## Vérifications effectuées
- TypeScript : aucune erreur.
- Tests existants : 20 tests réussis.
- Compilation de production : réussie.
- Navigateur Chromium : 320 × 740, 390 × 844 et 1280 × 1800. Accueil, Continuer, connexion, inscription, récupération, afficher/masquer le mot de passe, animations, pause/reprise, logos chargés, page Analyses et absence de débordement horizontal.
- Préférence système de réduction des animations respectée.

## Limites de la vérification
- Aucun compte réel n’a été créé. La connexion Google, les e-mails de récupération et les données privées n’ont pas été vérifiés en ligne : les clés Supabase ne sont pas fournies dans l’archive. Les services existants restent à configurer comme décrit dans le README.
- Les captures originales existent pour six jeux. JetX et Spaceman conservent des illustrations explicitement identifiées, sans inventer de fausses captures officielles.
- Les textes d’accueil ont été rédigés pour cette livraison et ne promettent aucun gain.

## Sources des logos
- 1win : https://1win.design/logotype (tracés SVG de la page de marque).
- 1xBet : https://logotic.me/item/7487/1xbet/
- Melbet : https://logotic.me/item/7456/melbet/ et https://logotic.me/item/7457/melbet-dark/
- Betwinner : https://globet.pro/images/bookmakers/betwinner-logo.jpg

## Démarrer
Suivre le README existant. Depuis le dossier PredictorWin : `bun install`, puis `bun run dev`. Pour la production : `bun run build`, puis `bun run start`.
