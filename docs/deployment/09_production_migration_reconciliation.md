# Registre de réconciliation des migrations PredictorWin

État constaté le 2026-12-29 sur le projet Supabase `edthyhjociayomquyevh`.

## Historique enregistré en production

Les 16 versions ci-dessous sont retournées par l'historique Supabase. Elles sont déjà enregistrées en production et ne doivent pas être rejouées.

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

## Fichiers de migration actuellement versionnés

- `supabase/migrations/202612280001_approval_gate.sql`
- `supabase/migrations/202612291832_admin_notifications_insert.sql`
- `supabase/migrations/202612291840_private_proof_storage.sql`
- `supabase/migrations/20261229193756_predictorwin_ai_media_uploads.sql`
- `supabase/migrations/20261229194215_predictorwin_ai_media_policy_consolidation.sql`
- `supabase/migrations/20261229194245_predictorwin_training_access_15_referrals.sql`
- `supabase/migrations/20261229200915_fix_admin_user_list_email_type.sql`
- `supabase/migrations/20261229200947_fix_game_access_referral_auth_scope.sql`

## Écarts à ne pas masquer

Le dépôt ne contient pas le SQL source des huit versions de production suivantes :

- 20261229180228 — predictorwin_authenticated_access
- 20261229180229 — predictorwin_admin_console
- 20261229183059 — predictorwin_admin_notifications_insert
- 20261229183749 — predictorwin_remove_referral_game_gate
- 20261229183816 — predictorwin_referral_codes
- 20261229184043 — predictorwin_restore_member_gates_admin_bypass
- 20261229184046 — predictorwin_restore_game_rls_gates
- 20261229184403 — predictorwin_admin_proofs_rls
- 20261229184428 — predictorwin_admin_proofs_table_grants
- 20261229184815 — predictorwin_admin_notification_media

Correction : la liste comporte **10 versions** absentes du dépôt, et non huit. Les huit fichiers locaux incluent un ancien fichier `202612280001_approval_gate.sql` dont la version ne correspond pas à une entrée de l'historique de production. Le nom du fichier `202612291832_admin_notifications_insert.sql` ne correspond pas non plus exactement à la version de production `20261229183059`.

## Règle de sécurité

Ce registre est un relevé de l'historique, pas une migration SQL exécutable. Aucun historique de production n'a été supprimé, réinitialisé ou rejoué. Ne pas fabriquer le contenu des migrations manquantes à partir de leur nom. Pour reconstituer les sources manquantes, comparer les définitions actuelles du schéma, fonctions, triggers, politiques RLS, buckets et grants avec les changements Git historiques disponibles, puis produire des migrations de convergence idempotentes et les valider sur une base de test avant toute application en production.

Les deux migrations de correction de décembre 29 à 20:09 sont versionnées sous leurs versions exactes et ont déjà été appliquées en production.
