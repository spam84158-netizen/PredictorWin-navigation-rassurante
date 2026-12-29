-- Store an IANA timezone preference per user. NULL means follow the device timezone.
alter table public.profiles add column if not exists timezone text;
alter table public.profiles alter column timezone set default null;
comment on column public.profiles.timezone is 'IANA timezone selected by the user; null means automatic device timezone.';
