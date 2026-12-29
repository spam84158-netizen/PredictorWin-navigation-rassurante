-- Installation NEUVE uniquement. Copie du schéma original conservé dans drizzle/migrations.
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  display_name text NOT NULL DEFAULT '' CHECK (length(display_name) <= 100),
  preferred_platform text CHECK (preferred_platform IN ('1xBet','Melbet','Betwinner','1Win')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY profiles_insert ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE TABLE public.proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  file_path text NOT NULL UNIQUE,
  original_name text NOT NULL CHECK (length(original_name) <= 255),
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime')),
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 52428800),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX proofs_user_created_idx ON public.proofs (user_id, created_at DESC);
GRANT SELECT, INSERT ON public.proofs TO authenticated;
GRANT ALL ON public.proofs TO service_role;
ALTER TABLE public.proofs ENABLE ROW LEVEL SECURITY;
CREATE POLICY proofs_read ON public.proofs FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY proofs_insert ON public.proofs FOR INSERT TO authenticated WITH CHECK (
  user_id = (select auth.uid())
  AND status = 'pending'
  AND split_part(file_path, '/', 1) = (select auth.uid())::text
  AND EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'proofs' AND name = file_path)
);

CREATE POLICY proof_files_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'proofs' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY proof_files_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'proofs' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY proof_files_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'proofs' AND (storage.foldername(name))[1] = (select auth.uid())::text AND NOT EXISTS (SELECT 1 FROM public.proofs WHERE file_path = name));

CREATE TABLE public.game_rounds (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL,
  game text NOT NULL CHECK (game IN ('lucky-jet','aviator','jetx','spaceman','mines','towers','instant-double','gates-of-olympus')),
  value numeric(12,2) NOT NULL CHECK (value >= 0 AND value <= 1000000),
  observed_at timestamptz,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','import')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX game_rounds_user_game_idx ON public.game_rounds (user_id, game, id DESC);
GRANT SELECT, INSERT, DELETE ON public.game_rounds TO authenticated;
GRANT ALL ON public.game_rounds TO service_role;
ALTER TABLE public.game_rounds ENABLE ROW LEVEL SECURITY;
CREATE POLICY game_rounds_read ON public.game_rounds FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY game_rounds_insert ON public.game_rounds FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY game_rounds_delete ON public.game_rounds FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.analysis_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL,
  game text NOT NULL CHECK (game IN ('lucky-jet','aviator','jetx','spaceman','mines','towers','instant-double','gates-of-olympus')),
  computed_at timestamptz NOT NULL DEFAULT now(),
  sample_size integer NOT NULL CHECK (sample_size >= 0),
  engine_version text NOT NULL,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX analysis_runs_user_idx ON public.analysis_runs (user_id, id DESC);
GRANT SELECT, INSERT, DELETE ON public.analysis_runs TO authenticated;
GRANT ALL ON public.analysis_runs TO service_role;
ALTER TABLE public.analysis_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY analysis_runs_read ON public.analysis_runs FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY analysis_runs_insert ON public.analysis_runs FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY analysis_runs_delete ON public.analysis_runs FOR DELETE TO authenticated USING (user_id = (select auth.uid()));