-- Private user media intake for the AI workspace (screenshots, photos and videos).
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'predictorwin-ai-uploads',
  'predictorwin-ai-uploads',
  false,
  52428800,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = 52428800,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.ai_media_uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  original_name text not null check (length(original_name) between 1 and 255),
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  prompt text not null default '' check (length(prompt) <= 2000),
  status text not null default 'pending' check (status in ('pending','reviewed','rejected')),
  admin_note text not null default '' check (length(admin_note) <= 1000),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists ai_media_uploads_created_at_idx
  on public.ai_media_uploads (created_at desc);
create index if not exists ai_media_uploads_user_created_idx
  on public.ai_media_uploads (user_id, created_at desc);

alter table public.ai_media_uploads enable row level security;
grant select, insert on public.ai_media_uploads to authenticated;
grant update (status, admin_note, reviewed_at) on public.ai_media_uploads to authenticated;

drop policy if exists ai_media_owner_read on public.ai_media_uploads;
create policy ai_media_owner_read on public.ai_media_uploads
for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists ai_media_owner_insert on public.ai_media_uploads;
create policy ai_media_owner_insert on public.ai_media_uploads
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and (storage_path like ((select auth.uid())::text || '/%'))
  and exists (
    select 1 from storage.objects o
    where o.bucket_id = 'predictorwin-ai-uploads'
      and o.name = storage_path
  )
);

drop policy if exists ai_media_admin_read on public.ai_media_uploads;
create policy ai_media_admin_read on public.ai_media_uploads
for select to authenticated
using ((select public.predictorwin_is_admin()));

drop policy if exists ai_media_admin_update on public.ai_media_uploads;
create policy ai_media_admin_update on public.ai_media_uploads
for update to authenticated
using ((select public.predictorwin_is_admin()))
with check ((select public.predictorwin_is_admin()));

drop policy if exists ai_media_storage_owner_insert on storage.objects;
create policy ai_media_storage_owner_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'predictorwin-ai-uploads'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists ai_media_storage_owner_read on storage.objects;
create policy ai_media_storage_owner_read on storage.objects
for select to authenticated
using (
  bucket_id = 'predictorwin-ai-uploads'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists ai_media_storage_admin_read on storage.objects;
create policy ai_media_storage_admin_read on storage.objects
for select to authenticated
using (
  bucket_id = 'predictorwin-ai-uploads'
  and (select public.predictorwin_is_admin())
);

drop policy if exists ai_media_storage_owner_delete on storage.objects;
create policy ai_media_storage_owner_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'predictorwin-ai-uploads'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not exists (
    select 1 from public.ai_media_uploads m where m.storage_path = name
  )
);

commit;
