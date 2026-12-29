-- Server-side training unlock: 15 confirmed referred accounts, with admin bypass.
begin;
create or replace function public.predictorwin_training_access()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'referral_code', p.referral_code,
    'referral_count', count(u.id) filter (where u.email_confirmed_at is not null),
    'required', 15,
    'unlocked',
      (select public.predictorwin_is_admin())
      or count(u.id) filter (where u.email_confirmed_at is not null) >= 15
  )
  from public.profiles p
  left join public.profiles invited on invited.referred_by = p.id
  left join auth.users u on u.id = invited.id
  where p.id = (select auth.uid())
  group by p.id, p.referral_code;
$function$;
revoke all on function public.predictorwin_training_access() from public, anon;
grant execute on function public.predictorwin_training_access() to authenticated;
commit;
