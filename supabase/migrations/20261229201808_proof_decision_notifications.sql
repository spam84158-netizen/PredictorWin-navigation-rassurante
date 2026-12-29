create table if not exists public.predictorwin_user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  proof_id uuid unique references public.proofs(id) on delete cascade,
  notification_type text not null check (notification_type in ('proof_approved','proof_rejected')),
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.predictorwin_user_notifications enable row level security;
revoke all on public.predictorwin_user_notifications from anon;
grant select, update on public.predictorwin_user_notifications to authenticated;

drop policy if exists predictorwin_user_notifications_owner_read on public.predictorwin_user_notifications;
create policy predictorwin_user_notifications_owner_read
on public.predictorwin_user_notifications for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists predictorwin_user_notifications_owner_update on public.predictorwin_user_notifications;
create policy predictorwin_user_notifications_owner_update
on public.predictorwin_user_notifications for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create or replace function public.predictorwin_admin_review_proof(p_proof_id uuid, p_status text)
returns table(proof_id uuid, user_id uuid, status text, changed boolean, notification_id uuid)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proof record;
  v_notification_id uuid;
begin
  if not public.predictorwin_is_admin() then
    raise exception 'admin only';
  end if;
  if p_status not in ('approved', 'rejected') then
    raise exception 'invalid proof status';
  end if;

  update public.proofs p
  set status = p_status
  where p.id = p_proof_id and p.status = 'pending'
  returning p.id, p.user_id, p.status into v_proof;

  if found then
    insert into public.predictorwin_user_notifications
      (user_id, proof_id, notification_type, title, body)
    values (
      v_proof.user_id,
      v_proof.id,
      case when p_status = 'approved' then 'proof_approved' else 'proof_rejected' end,
      case when p_status = 'approved' then 'Preuve approuvée' else 'Preuve refusée' end,
      case when p_status = 'approved'
        then 'Votre preuve a été validée. Vos accès autorisés sont maintenant disponibles.'
        else 'Votre preuve a été refusée. Consultez votre espace pour connaître la suite à donner.'
      end
    )
    on conflict (proof_id) do nothing
    returning id into v_notification_id;

    if v_notification_id is null then
      select n.id into v_notification_id
      from public.predictorwin_user_notifications n
      where n.proof_id = v_proof.id;
    end if;

    return query select v_proof.id, v_proof.user_id, v_proof.status, true, v_notification_id;
    return;
  end if;

  select p.id, p.user_id, p.status
  into v_proof
  from public.proofs p
  where p.id = p_proof_id;

  if not found then
    raise exception 'proof not found';
  end if;
  if v_proof.status <> p_status then
    raise exception 'proof already reviewed with a different decision';
  end if;

  select n.id into v_notification_id
  from public.predictorwin_user_notifications n
  where n.proof_id = v_proof.id;

  return query select v_proof.id, v_proof.user_id, v_proof.status, false, v_notification_id;
end;
$function$;

revoke all on function public.predictorwin_admin_review_proof(uuid, text) from public;
grant execute on function public.predictorwin_admin_review_proof(uuid, text) to authenticated;
