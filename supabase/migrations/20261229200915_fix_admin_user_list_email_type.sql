-- Fix the admin users RPC return type so all three admin queues can load.
-- auth.users.email is varchar while the declared RPC output is text.
create or replace function public.predictorwin_admin_list_users()
returns table(
  id uuid,
  email text,
  created_at timestamptz,
  confirmed boolean,
  banned boolean,
  ban_reason text
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if not public.predictorwin_is_admin() then
    raise exception 'admin only';
  end if;

  return query
  select
    u.id,
    coalesce(u.email, '')::text,
    u.created_at,
    (u.email_confirmed_at is not null),
    (b.user_id is not null),
    coalesce(b.reason, '')::text
  from auth.users u
  left join public.predictorwin_account_bans b on b.user_id = u.id
  order by u.created_at desc
  limit 500;
end;
$function$;
