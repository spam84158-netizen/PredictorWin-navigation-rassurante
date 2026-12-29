-- Applied in Supabase production as migration 20261229203132.
alter table public.analysis_runs
  add column if not exists analysis_id uuid
  generated always as (
    case
      when coalesce(summary ->> 'analysisId', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (summary ->> 'analysisId')::uuid
      else null
    end
  ) stored;

do $block$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'analysis_runs_user_analysis_id_key'
      and conrelid = 'public.analysis_runs'::regclass
  ) then
    alter table public.analysis_runs
      add constraint analysis_runs_user_analysis_id_key unique (user_id, analysis_id);
  end if;
end
$block$;

comment on column public.analysis_runs.analysis_id is
  'Idempotency key extracted from summary.analysisId; prevents duplicate saves for one analysis.';
