-- Applied in Supabase production as migration 20261229203322.
-- Proof files are uploaded with upsert:false and become immutable once stored.
-- There is no application flow that requires replacing an existing proof object.
drop policy if exists proof_files_update on storage.objects;
