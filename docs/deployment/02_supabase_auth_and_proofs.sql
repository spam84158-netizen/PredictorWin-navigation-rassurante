-- Upgrade additive, for new AND existing installations. Review before applying.
BEGIN;
ALTER TABLE public.proofs ADD COLUMN IF NOT EXISTS video_url text;
ALTER TABLE public.proofs ADD CONSTRAINT proofs_video_url_https CHECK (
  video_url IS NULL OR (length(video_url) <= 2048 AND video_url ~ '^https://[^/@[:space:]]+[^[:space:]]*$')
);
-- Existing legacy profiles are retained. New writes must reference real Supabase users.
ALTER TABLE public.profiles ADD CONSTRAINT profiles_auth_user_fk FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;
CREATE OR REPLACE FUNCTION public.predictorwin_create_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles(id, display_name) VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data ->> 'full_name', ''),100)) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.predictorwin_create_profile() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS predictorwin_profile_on_signup ON auth.users;
CREATE TRIGGER predictorwin_profile_on_signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.predictorwin_create_profile();
INSERT INTO public.profiles(id,display_name) SELECT id, left(coalesce(raw_user_meta_data ->> 'full_name',''),100) FROM auth.users ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS proofs_insert ON public.proofs;
CREATE POLICY proofs_insert ON public.proofs FOR INSERT TO authenticated WITH CHECK (
  user_id = (select auth.uid()) AND status = 'pending' AND split_part(file_path,'/',1) = (select auth.uid())::text
  AND (
    (video_url IS NULL AND EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='proofs' AND name=file_path))
    OR (video_url IS NOT NULL AND split_part(file_path,'/',2)='links' AND mime_type='video/mp4' AND size_bytes=1)
  )
);
-- EVERY proof from the latest submission must be approved, not just a random last row.
CREATE OR REPLACE FUNCTION public.predictorwin_has_access() RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT coalesce(bool_and(p.status='approved'),false)
  FROM public.proofs p WHERE p.user_id=(select auth.uid())
  AND p.created_at=(SELECT max(q.created_at) FROM public.proofs q WHERE q.user_id=(select auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.predictorwin_has_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.predictorwin_has_access() TO authenticated;
DROP POLICY IF EXISTS game_rounds_read ON public.game_rounds;
DROP POLICY IF EXISTS game_rounds_insert ON public.game_rounds;
DROP POLICY IF EXISTS game_rounds_delete ON public.game_rounds;
CREATE POLICY game_rounds_read ON public.game_rounds FOR SELECT TO authenticated USING (user_id=(select auth.uid()) AND (select public.predictorwin_has_access()));
CREATE POLICY game_rounds_insert ON public.game_rounds FOR INSERT TO authenticated WITH CHECK (user_id=(select auth.uid()) AND (select public.predictorwin_has_access()));
CREATE POLICY game_rounds_delete ON public.game_rounds FOR DELETE TO authenticated USING (user_id=(select auth.uid()) AND (select public.predictorwin_has_access()));
DROP POLICY IF EXISTS analysis_runs_read ON public.analysis_runs;
DROP POLICY IF EXISTS analysis_runs_insert ON public.analysis_runs;
DROP POLICY IF EXISTS analysis_runs_delete ON public.analysis_runs;
CREATE POLICY analysis_runs_read ON public.analysis_runs FOR SELECT TO authenticated USING (user_id=(select auth.uid()) AND (select public.predictorwin_has_access()));
CREATE POLICY analysis_runs_insert ON public.analysis_runs FOR INSERT TO authenticated WITH CHECK (user_id=(select auth.uid()) AND (select public.predictorwin_has_access()));
CREATE POLICY analysis_runs_delete ON public.analysis_runs FOR DELETE TO authenticated USING (user_id=(select auth.uid()) AND (select public.predictorwin_has_access()));
COMMIT;
