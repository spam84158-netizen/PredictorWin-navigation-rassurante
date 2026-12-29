-- Lock engine data at database level until the user's latest proof is approved.
-- The browser cannot bypass this gate by calling Supabase REST directly.

DROP POLICY IF EXISTS game_rounds_read ON public.game_rounds;
DROP POLICY IF EXISTS game_rounds_insert ON public.game_rounds;
DROP POLICY IF EXISTS game_rounds_delete ON public.game_rounds;

CREATE POLICY game_rounds_read ON public.game_rounds
FOR SELECT TO authenticated
USING (
  user_id = (select auth.uid())
  AND (SELECT p.status FROM public.proofs p
       WHERE p.user_id = (select auth.uid())
       ORDER BY p.created_at DESC, p.id DESC LIMIT 1) = 'approved'
);

CREATE POLICY game_rounds_insert ON public.game_rounds
FOR INSERT TO authenticated
WITH CHECK (
  user_id = (select auth.uid())
  AND (SELECT p.status FROM public.proofs p
       WHERE p.user_id = (select auth.uid())
       ORDER BY p.created_at DESC, p.id DESC LIMIT 1) = 'approved'
);

CREATE POLICY game_rounds_delete ON public.game_rounds
FOR DELETE TO authenticated
USING (
  user_id = (select auth.uid())
  AND (SELECT p.status FROM public.proofs p
       WHERE p.user_id = (select auth.uid())
       ORDER BY p.created_at DESC, p.id DESC LIMIT 1) = 'approved'
);

DROP POLICY IF EXISTS analysis_runs_read ON public.analysis_runs;
DROP POLICY IF EXISTS analysis_runs_insert ON public.analysis_runs;
DROP POLICY IF EXISTS analysis_runs_delete ON public.analysis_runs;

CREATE POLICY analysis_runs_read ON public.analysis_runs
FOR SELECT TO authenticated
USING (
  user_id = (select auth.uid())
  AND (SELECT p.status FROM public.proofs p
       WHERE p.user_id = (select auth.uid())
       ORDER BY p.created_at DESC, p.id DESC LIMIT 1) = 'approved'
);

CREATE POLICY analysis_runs_insert ON public.analysis_runs
FOR INSERT TO authenticated
WITH CHECK (
  user_id = (select auth.uid())
  AND (SELECT p.status FROM public.proofs p
       WHERE p.user_id = (select auth.uid())
       ORDER BY p.created_at DESC, p.id DESC LIMIT 1) = 'approved'
);

CREATE POLICY analysis_runs_delete ON public.analysis_runs
FOR DELETE TO authenticated
USING (
  user_id = (select auth.uid())
  AND (SELECT p.status FROM public.proofs p
       WHERE p.user_id = (select auth.uid())
       ORDER BY p.created_at DESC, p.id DESC LIMIT 1) = 'approved'
);
