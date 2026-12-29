# PredictorWin — Supabase autonome

Projet TanStack Start corrigé pour un hébergement Node indépendant. Aucun compte, jeton, client ID ou service Lovable n'est nécessaire. Les moteurs et les liens/codes du projet d'origine sont conservés.

## 1. Installation

Prérequis : Node 22.12+ (Node 24 conseillé), Bun 1.3+. Le serveur Node est obligatoire : ce projet n'est pas une SPA à déposer sur un hébergement statique.

```sh
bun install --frozen-lockfile
cp .env.example .env
# Remplir les valeurs dans .env (ne jamais le committer)
bun run dev
```

Ouvrir http://localhost:3000. Sans clés, les pages publiques s'ouvrent et les formulaires indiquent explicitement que Supabase n'est pas configuré. Aucune fausse connexion ni faux envoi n'est effectué.

## 2. Variables de VOTRE projet Supabase

Dans Supabase → Project Settings → API (ou API Keys), récupérer l'URL et la clé **publishable** (ou l'ancienne clé **anon**).

| Variable | Usage |
|---|---|
| `SUPABASE_URL` | URL Supabase côté serveur |
| `SUPABASE_PUBLISHABLE_KEY` ou `SUPABASE_ANON_KEY` | Clé publique côté serveur pour requêtes avec RLS |
| `VITE_SUPABASE_URL` | Même URL, intégrée au navigateur à la compilation |
| `VITE_SUPABASE_PUBLISHABLE_KEY` ou `VITE_SUPABASE_ANON_KEY` | Même clé publique, navigateur |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé service_role/secret, **serveur uniquement**, validation admin et provisioning Storage |
| `PREDICTORWIN_ADMIN_EMAILS` | Adresses admin séparées par virgules, **serveur uniquement** |
| `VITE_WELCOME_VIDEO_URL` | Facultatif : `/videos/bienvenue.mp4` ou lien HTTPS direct |
| `DATABASE_URL` | Facultatif : outils Drizzle seulement |

Ne jamais créer `VITE_SUPABASE_SERVICE_ROLE_KEY`. Les variables `VITE_` doivent être présentes **avant** `bun run build`. Recompiler après leur modification. Ne jamais mettre de clé privée dans GitHub ou dans une conversation.

## 3. Migration du schéma et création du bucket privé

Faire une sauvegarde avant toute opération. Les migrations historiques `drizzle/migrations` et `supabase/migrations` restent inchangées. Les fichiers corrigés à exécuter sont dans `docs/deployment`.

### Installation neuve

1. Créer le bucket via l'API officielle Storage : `bun scripts/migrate-storage.ts`. Le script lit votre `.env`, crée ou configure `proofs` **privé**, 50 Mo maximum par fichier, images et vidéos uniquement. Cette étape fait partie du provisioning/migration ; le bucket n'est jamais créé par insertion SQL dans `storage.buckets`.
2. Dans Supabase → SQL Editor, exécuter `docs/deployment/01_core.sql` une seule fois.
3. Exécuter `docs/deployment/02_supabase_auth_and_proofs.sql` une seule fois. Ne pas réexécuter ensuite l'ancienne migration `202612280001_approval_gate.sql`, qui utilisait un contrôle moins strict.

### Installation déjà existante

1. Sauvegarder vos données ; ne pas réexécuter `01_core.sql` si les tables existent.
2. Exécuter `bun scripts/migrate-storage.ts` pour configurer le bucket.
3. Exécuter uniquement `02_supabase_auth_and_proofs.sql` une fois. Si les colonnes/contraintes de cette migration existent déjà, ne pas relancer le fichier sans revue SQL.

Le profil est automatiquement créé pour les nouveaux comptes Supabase. Chaque utilisateur ne peut lire/modifier que son profil et lire/insérer que ses preuves. Il ne peut pas s'approuver. Les données des moteurs sont protégées par RLS jusqu'à l'approbation de **toutes les preuves du dernier envoi**. Un nouvel envoi remplace l'ancien état de validation.

**Comptes historiques :** les comptes Lovable Auth ne deviennent pas automatiquement des comptes Supabase Auth. Les profils existants sont conservés ; la nouvelle clé étrangère est `NOT VALID` afin de ne pas supprimer les anciennes lignes. Avant une mise en production avec des comptes existants, préparer une migration contrôlée des utilisateurs et de leurs identifiants/propriétés. Ne pas associer des données privées uniquement sur un e-mail déclaré côté navigateur.

## 4. Email, Google et redirections

Dans Supabase → Authentication → Providers, activer **Email** et garder **Confirm email** activé. Le formulaire de création demande de confirmer l'e-mail et n'ouvre pas automatiquement l'accès.

Dans Authentication → URL Configuration :
- Site URL : `https://votre-domaine.tld`.
- Redirect URLs : `https://votre-domaine.tld/auth/callback`, `https://votre-domaine.tld/auth/callback?returnTo=*`, `https://votre-domaine.tld/reset-password?type=recovery` et, en développement, leurs équivalents `http://localhost:3000/...`. Restreindre ces URLs à vos domaines réels.
- Les liens PKCE email/récupération doivent être ouverts dans le même navigateur que la demande. En cas d'expiration, demander un nouveau lien.

Google :
1. Créer un client OAuth **Web application** dans Google Cloud Console.
2. Ajouter comme URI de redirection autorisée `https://VOTRE-PROJET.supabase.co/auth/v1/callback` (reprendre l'URL affichée par Supabase).
3. Activer Google dans Authentication → Providers et renseigner son client ID et client secret **dans Supabase**, pas dans le navigateur ni dans ce ZIP.
4. Tester `/connexion` → Continuer avec Google sur votre domaine.

La récupération envoie un e-mail vers `/reset-password`, vérifie le contexte de récupération, puis appelle Supabase pour modifier le mot de passe. Aucun mot de passe 1win n'est demandé. Pour une délivrabilité fiable en production, configurer votre SMTP dans Supabase Auth et vérifier ses limites.

## 5. Parcours et preuves

Accueil animé → **Continuer** → connexion email/Google → **/plateformes** → seule **1win** disponible → **/inscription** avec **Annuler** en haut → consignes → deux liens affiliés et deux codes d'origine → preuves → **/admin** → accès aux modules.

Dans /inscription, le formulaire de preuve accepte une photo ou une vidéo par envoi (50 Mo maximum). Le navigateur transfère le fichier directement vers le bucket privé, puis une fonction serveur vérifie le chemin, la taille et la signature avant d'enregistrer la preuve. Captures demandées : formulaire/code promo, rechargement de 3 000 selon conditions/devise du partenaire, profil et identifiant. Masquer mots de passe, moyens de paiement et données confidentielles.

Les preuves d'inscription vont dans le bucket privé Supabase Storage `proofs`, dans le dossier de l'identifiant utilisateur. Le propriétaire et l'admin via URL signée peuvent les examiner. Les fichiers ne sont jamais publiés.

Si l'envoi vidéo échoue, le champ **« Impossible d'envoyer la vidéo ? Collez son lien ici »** accepte un lien HTTPS. L'application n'envoie pas votre fichier à un autre service : vous choisissez où il est hébergé et donnez à l'admin l'accès nécessaire. Ce lien reste une preuve en attente ; l'admin l'ouvre manuellement. Un lien n'est ni une validation automatique ni la garantie que le fichier existe.

Pour administrer : créer/confirmer votre compte Supabase avec une adresse de PREDICTORWIN_ADMIN_EMAILS, vous connecter puis ouvrir /admin. L'onglet Médias IA liste les fichiers envoyés depuis /espace-ia, avec utilisateur, date, type, aperçu, lecture vidéo et ouverture du fichier original. Les autorisations sont vérifiées côté serveur avec Supabase `getUser()` ; la clé serveur n'est jamais exposée au navigateur.

## 6 bis. Espace IA et centre de formation

- /espace-ia accepte jusqu'à 10 fichiers par envoi : captures, photos et vidéos (50 Mo par fichier), avec une demande textuelle facultative.
- Les fichiers IA sont stockés séparément dans le bucket privé predictorwin-ai-uploads. La table public.ai_media_uploads conserve le propriétaire, le nom d'origine, le type MIME, la taille, la demande et l'état.
- L'administration consulte ces envois dans /admin → Médias IA. Les URL d'aperçu sont signées et temporaires ; les fichiers ne sont pas publics.
- Le centre /formation comporte un parcours par jeu. Il se débloque à 15 comptes parrainés ayant confirmé leur e-mail ; les trois comptes administrateurs autorisés y accèdent directement.
- L'enregistrement des médias est actif ; l'analyse automatique d'images/vidéos n'est pas simulée. Elle nécessite un fournisseur multimodal connecté.
## 6. Où placer VOTRE vidéo de présentation ?

- Fichier : `public/videos/bienvenue.mp4`, puis `VITE_WELCOME_VIDEO_URL=/videos/bienvenue.mp4`.
- Lien : `VITE_WELCOME_VIDEO_URL=https://.../video.mp4`.
- Vidéos par jeu : `public/catalogue-media/` et `src/lib/catalogue-media.ts`.

Voir aussi `public/videos/README.md`. Les vidéos de présentation sont distinctes des preuves privées des utilisateurs.

## 7. Vérifier et déployer

```sh
bun run typecheck
bun run test --maxWorkers=2
bun run build
bun run start
```

Déployer sur un hébergeur supportant Node (VPS, conteneur, Render ou équivalent). Commande d'installation `bun install --frozen-lockfile`, compilation `bun run build`, lancement `node .output/server/index.mjs`. Installer les variables serveur dans le gestionnaire de secrets de l'hébergeur. Le serveur écoute `PORT` ; configurer le proxy HTTPS et votre domaine. Ne pas réécrire toutes les URLs vers `index.html` : TanStack gère pages, SSR et fonctions serveur.

`GitHub` stocke le code ; un domaine ou un assistant de programmation ne fournit pas à lui seul un serveur Node. Le ZIP n'inclut ni `.env`, ni `node_modules`, ni `.output`, ni `.git`.

## Vérifications encore nécessaires sur votre Supabase

Les clés du propriétaire n'étaient pas fournies pour cette correction : les vrais comptes, e-mails, OAuth, fichiers privés et décisions admin doivent donc être testés après configuration, avec deux utilisateurs pour vérifier l'isolation. Checklist détaillée : `docs/VERIFICATION-FINALE.md`. Aucun service distant ni migration sur votre Supabase n'a été exécuté ici.
