-- Consolidate owner/admin SELECT checks without broadening access.
begin;
drop policy if exists ai_media_owner_read on public.ai_media_uploads;
drop policy if exists ai_media_admin_read on public.ai_media_uploads;
create policy ai_media_owner_or_admin_read on public.ai_media_uploads
for select to authenticated
using (user_id = (select auth.uid()) or (select public.predictorwin_is_admin()));
drop policy if exists ai_media_storage_owner_read on storage.objects;
drop policy if exists ai_media_storage_admin_read on storage.objects;
create policy ai_media_storage_owner_or_admin_read on storage.objects
for select to authenticated
using (bucket_id = 'predictorwin-ai-uploads' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.predictorwin_is_admin())));
commit;
