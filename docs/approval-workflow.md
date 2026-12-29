# Parcours d’inscription et validation PredictorWin

## Parcours utilisateur
1. La page d’accueil présente les animations et les maquettes des jeux.
2. `CONTINUER` ouvre `/connexion`.
3. La création de compte redirige vers `/inscription`.
4. L’utilisateur lit les consignes 1win, choisit un lien partenaire, utilise le code promo et revient déposer ses captures.
5. Plusieurs photos/vidéos peuvent être envoyées en une fois (10 fichiers maximum, 100 Mo au total).
6. L’administrateur examine chaque preuve dans `/admin`. Toutes les preuves de la dernière soumission doivent être approuvées pour ouvrir les moteurs.
7. Après approbation, `/espace` affiche le catalogue complet. Les routes moteur vérifient aussi l’accès côté serveur et les politiques RLS protègent les données.

## Configuration administrateur
- Définir `PREDICTORWIN_ADMIN_EMAILS` côté serveur avec une liste d’adresses e-mail séparées par des virgules.
- Définir `SUPABASE_SERVICE_ROLE_KEY` uniquement dans les secrets serveur. Ne jamais exposer cette clé dans une variable `VITE_` ni dans le navigateur.
- Déployer la migration `supabase/migrations/202612280001_approval_gate.sql` dans le projet Supabase.
- Le bucket privé Supabase Storage `proofs` doit exister avec les politiques du schéma initial.

## Limites importantes
- Une page web ne peut pas empêcher de façon absolue les captures d’écran ou les enregistrements d’écran du système d’exploitation.
- L’approbation confirme uniquement les preuves examinées par l’administrateur. Elle ne garantit aucun résultat de jeu.
