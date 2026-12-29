-- The game-access RLS predicate reads auth.users to count confirmed referrals.
-- Run it as the function owner; callers receive only the boolean access decision.
create or replace function public.predictorwin_has_game_access(p_game text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select
    lower(coalesce((select auth.jwt() ->> 'email'), '')) in (
      'spam84158@gmail.com',
      'mael91420@gmail.com',
      'halowedyuiiirei@gmail.com'
    )
    or (
      (select public.predictorwin_has_access())
      and (
        lower(coalesce(p_game, '')) not in ('aviator', 'jetx', 'instant-double')
        or (
          select count(*) >= 5
          from public.profiles invited
          join auth.users u on u.id = invited.id
          where invited.referred_by = (select auth.uid())
            and u.email_confirmed_at is not null
        )
      )
    );
$function$;
