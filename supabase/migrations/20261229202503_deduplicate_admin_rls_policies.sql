-- Applied in Supabase production as migration 20261229202503.
-- Remove redundant permissive policies without changing owner/admin access.
drop policy if exists predictorwin_admin_bans_select on public.predictorwin_account_bans;

drop policy if exists predictorwin_notifications_admin_insert on public.predictorwin_notifications;
drop policy if exists predictorwin_admin_notifications_insert on public.predictorwin_notifications;
create policy predictorwin_admin_notifications_insert
on public.predictorwin_notifications
for insert to authenticated
with check (
  (select public.predictorwin_is_admin())
  and lower(created_by) = lower(coalesce((select auth.jwt() ->> 'email'), ''))
);

drop policy if exists predictorwin_admin_proofs_read on public.proofs;
drop policy if exists proofs_read on public.proofs;
create policy proofs_read
on public.proofs
for select to authenticated
using (
  user_id = (select auth.uid())
  or (select public.predictorwin_is_admin())
);
