# Validation administrative des inscriptions

## Parcours côté utilisateur
1. L'utilisateur se connecte ou crée son compte.
2. Il envoie sa preuve depuis **Partenaires et codes promo**.
3. La preuve est enregistrée avec le statut `pending`.
4. Tous les moteurs `/jeux/:gameId` restent verrouillés tant que la dernière preuve n'est pas `approved`.
5. Après validation, le bouton « Vérifier à nouveau » recharge le statut et ouvre le moteur choisi sans repasser par un second catalogue.

## Approuver ou refuser une preuve
Dans le tableau de bord Supabase du projet, ouvrez **Table Editor → public.proofs**.
Repérez la preuve à partir de `original_name`, `user_id` et `created_at`, puis modifiez uniquement `status` :
- `approved` : autorise l'accès aux moteurs ;
- `rejected` : garde l'accès verrouillé et invite l'utilisateur à renvoyer une preuve ;
- `pending` : conserve l'attente.

La colonne `status` est contrôlée par le serveur pour l'accès aux moteurs. Les utilisateurs ne disposent d'aucune fonction applicative pour modifier eux-mêmes ce statut.

## Important
L'interface d'administration des validations n'est pas incluse dans cette archive. L'approbation se fait dans Supabase. Ne donnez jamais une clé `service_role` au navigateur et ne la placez jamais dans un fichier `.env` commité.

## Appliquer le verrouillage à la base
Exécutez `supabase/migrations/202612280001_approval_gate.sql` dans **Supabase → SQL Editor**. Cette migration remplace les règles RLS de `game_rounds` et `analysis_runs` : un compte non approuvé ne peut ni lire ni écrire l'historique moteur en appelant directement l'API.
