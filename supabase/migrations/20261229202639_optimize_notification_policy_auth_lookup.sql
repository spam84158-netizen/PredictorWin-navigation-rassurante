-- Applied in Supabase production as migration 20261229202639.
create or replace function public.predictorwin_current_email()
returns text
language sql
stable
security invoker
set search_path = ''
as $function$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$function$;
revoke all on function public.predictorwin_current_email() from public, anon;
grant execute on function public.predictorwin_current_email() to authenticated;

drop policy if exists predictorwin_admin_notifications_insert on public.predictorwin_notifications;
create policy predictorwin_admin_notifications_insert
on public.predictorwin_notifications
for insert to authenticated
with check (
  (select public.predictorwin_is_admin())
  and lower(created_by) = (select public.predictorwin_current_email())
);
