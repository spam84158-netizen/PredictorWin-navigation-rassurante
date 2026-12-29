-- Applied in Supabase production as migration 20261229203242.
-- Every application table has authenticated-only RLS policies.
-- Remove the broader table grants left on anon so RLS is not the only barrier.
revoke all privileges on all tables in schema public from anon;
revoke all privileges on all sequences in schema public from anon;
