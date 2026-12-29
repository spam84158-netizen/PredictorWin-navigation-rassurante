# Registre de réconciliation des migrations PredictorWin

État constaté le 2026-12-29 sur le projet Supabase `edthyhjociayomquyevh`.

## Historique enregistré en production

Les 25 versions ci-dessous sont retournées par l'historique Supabase. Elles sont déjà enregistrées en production et ne doivent pas être rejouées.

| Version | Nom enregistré en production |
|---|---|
| 20261229180228 | predictorwin_authenticated_access |
| 20261229180229 | predictorwin_admin_console |
| 20261229183059 | predictorwin_admin_notifications_insert |
| 20261229183436 | predictorwin_private_proof_storage |
| 20261229183749 | predictorwin_remove_referral_game_gate |
| 20261229183816 | predictorwin_referral_codes |
| 20261229184043 | predictorwin_restore_member_gates_admin_bypass |
| 20261229184046 | predictorwin_restore_game_rls_gates |
| 20261229184403 | predictorwin_admin_proofs_rls |
| 20261229184428 | predictorwin_admin_proofs_table_grants |
| 20261229184815 | predictorwin_admin_notification_media |
| 20261229193756 | predictorwin_ai_media_uploads |
| 20261229194215 | predictorwin_ai_media_policy_consolidation |
| 20261229194245 | predictorwin_training_access_15_referrals |
| 20261229200915 | fix_admin_user_list_email_type |
| 20261229200947 | fix_game_access_referral_auth_scope |
| 20261229201808 | proof_decision_notifications |
| 20261229201843 | lock_user_proof_notifications |
| 20261229201943 | restrict_anonymous_proof_review |
| 20261229202136 | backfill_approved_proof_notifications |
| 20261229202503 | deduplicate_admin_rls_policies |
| 20261229202639 | optimize_notification_policy_auth_lookup |
| 20261229203132 | analysis_run_idempotency |
| 20261229203242 | revoke_anon_public_table_grants |
| 20261229203322 | make_submitted_proof_objects_immutable |

## Fichiers de migration actuellement versionnés

- `supabase/migrations/202612280001_approval_gate.sql`
- `supabase/migrations/202612291832_admin_notifications_insert.sql`
- `supabase/migrations/202612291840_private_proof_storage.sql`
- `supabase/migrations/20261229193756_predictorwin_ai_media_uploads.sql`
- `supabase/migrations/20261229194215_predictorwin_ai_media_policy_consolidation.sql`
- `supabase/migrations/20261229194245_predictorwin_training_access_15_referrals.sql`
- `supabase/migrations/20261229200915_fix_admin_user_list_email_type.sql`
- `supabase/migrations/20261229200947_fix_game_access_referral_auth_scope.sql`
- `supabase/migrations/20261229201808_proof_decision_notifications.sql`
- `supabase/migrations/20261229201843_lock_user_proof_notifications.sql`
- `supabase/migrations/20261229201943_restrict_anonymous_proof_review.sql`
- `supabase/migrations/20261229202136_backfill_approved_proof_notifications.sql`
- `supabase/migrations/20261229202503_deduplicate_admin_rls_policies.sql`
- `supabase/migrations/20261229202639_optimize_notification_policy_auth_lookup.sql`
- `supabase/migrations/20261229203132_analysis_run_idempotency.sql`
- `supabase/migrations/20261229203242_revoke_anon_public_table_grants.sql`
- `supabase/migrations/20261229203322_make_submitted_proof_objects_immutable.sql`

## Écarts à ne pas masquer

Le dépôt ne contient pas le SQL source des onze versions de production suivantes :

- 20261229180228 — predictorwin_authenticated_access
- 20261229180229 — predictorwin_admin_console
- 20261229183059 — predictorwin_admin_notifications_insert
- 20261229183436 — predictorwin_private_proof_storage
- 20261229183749 — predictorwin_remove_referral_game_gate
- 20261229183816 — predictorwin_referral_codes
- 20261229184043 — predictorwin_restore_member_gates_admin_bypass
- 20261229184046 — predictorwin_restore_game_rls_gates
- 20261229184403 — predictorwin_admin_proofs_rls
- 20261229184428 — predictorwin_admin_proofs_table_grants
- 20261229184815 — predictorwin_admin_notification_media

Correction : la liste comporte **11 versions** de production dont le SQL source est absent du dépôt. Le dépôt contient maintenant dix-sept fichiers de migration, dont quatorze correspondent exactement à une version de production. Les trois fichiers historiques suivants sont non alignés : `202612280001_approval_gate.sql` n'a pas de version correspondante dans l'historique de production ; `202612291832_admin_notifications_insert.sql` ne correspond pas exactement à `20261229183059` ; `202612291840_private_proof_storage.sql` ne correspond pas exactement à `20261229183436`.

## Règle de sécurité

Ce registre est un relevé de l'historique, pas une migration SQL exécutable. Aucun historique de production n'a été supprimé, réinitialisé ou rejoué. Ne pas fabriquer le contenu des migrations manquantes à partir de leur nom. Pour reconstituer les sources manquantes, comparer les définitions actuelles du schéma, fonctions, triggers, politiques RLS, buckets et grants avec les changements Git historiques disponibles, puis produire des migrations de convergence idempotentes et les valider sur une base de test avant toute application en production.

Les migrations `20261229200915` et `20261229200947` sont versionnées sous leurs versions exactes et ont déjà été appliquées en production. Les migrations `20261229201808` et `20261229201843` ajoutent les notifications privées liées aux décisions de preuve et restreignent leur modification côté client ; `20261229201943` retire également l'exécution anonyme de la fonction de modération ; `20261229202136` crée une notification pour les preuves déjà approuvées, sans doublon ; `20261229202503` supprime des politiques permissives redondantes sans retirer les accès propriétaire/administrateur ; `20261229202639` encapsule la lecture de l'e-mail JWT dans une fonction SECURITY INVOKER et optimise la politique d'insertion des notifications ; `20261229203132` ajoute une clé d'idempotence unique aux analyses à partir de leur identifiant UUID ; `20261229203242` retire les privilèges de tables et séquences du rôle `anon`, puisque toutes les politiques applicatives sont réservées à `authenticated` ; `20261229203322` supprime la possibilité de remplacer un objet de preuve déjà téléversé, car l'application utilise `upsert:false`. Ces migrations ont été appliquées en production.
