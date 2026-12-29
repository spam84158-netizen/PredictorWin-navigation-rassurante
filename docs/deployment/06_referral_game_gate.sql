-- Parrainage obligatoire pour les modules Aviator, JetX et Instant Double.
-- L'accès aux autres modules reste soumis uniquement à l'approbation habituelle.
BEGIN;

CREATE OR REPLACE FUNCTION public.predictorwin_has_game_access(p_game text) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT
    lower(coalesce((select auth.jwt() ->> 'email'), '')) IN (
      'spam84158@gmail.com',
      'mael91420@gmail.com',
      'halowedyuiiirei@gmail.com'
    )
    OR (
      (select public.predictorwin_has_access())
      AND (
        lower(coalesce(p_game, '')) NOT IN ('aviator', 'jetx', 'instant-double')
        OR (
          SELECT count(*) >= 5
          FROM public.profiles invited
          JOIN auth.users u ON u.id = invited.id
          WHERE invited.referred_by = (select auth.uid())
            AND u.email_confirmed_at IS NOT NULL
        )
      )
    );
$$;

REVOKE ALL ON FUNCTION public.predictorwin_has_game_access(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.predictorwin_has_game_access(text) TO authenticated;

DROP POLICY IF EXISTS game_rounds_read ON public.game_rounds;
DROP POLICY IF EXISTS game_rounds_insert ON public.game_rounds;
DROP POLICY IF EXISTS game_rounds_delete ON public.game_rounds;
CREATE POLICY game_rounds_read ON public.game_rounds FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.predictorwin_has_game_access(game)));
CREATE POLICY game_rounds_insert ON public.game_rounds FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND (select public.predictorwin_has_game_access(game)));
CREATE POLICY game_rounds_delete ON public.game_rounds FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.predictorwin_has_game_access(game)));

DROP POLICY IF EXISTS analysis_runs_read ON public.analysis_runs;
DROP POLICY IF EXISTS analysis_runs_insert ON public.analysis_runs;
DROP POLICY IF EXISTS analysis_runs_delete ON public.analysis_runs;
CREATE POLICY analysis_runs_read ON public.analysis_runs FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.predictorwin_has_game_access(game)));
CREATE POLICY analysis_runs_insert ON public.analysis_runs FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND (select public.predictorwin_has_game_access(game)));
CREATE POLICY analysis_runs_delete ON public.analysis_runs FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.predictorwin_has_game_access(game)));

COMMIT;
