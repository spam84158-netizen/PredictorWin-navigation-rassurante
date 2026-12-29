insert into public.predictorwin_user_notifications(user_id,proof_id,notification_type,title,body)
select p.user_id,p.id,'proof_approved','Preuve approuvée','Votre preuve a été validée. Vos accès autorisés sont maintenant disponibles.'
from public.proofs p
where p.status='approved'
on conflict (proof_id) do nothing;
