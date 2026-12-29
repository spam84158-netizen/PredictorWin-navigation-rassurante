-- PredictorWin: accès immédiat des administrateurs autorisés.
-- Migration additive : ne modifie ni les tables du moteur, ni ses calculs.
BEGIN;

CREATE OR REPLACE FUNCTION public.predictorwin_has_access() RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT
    lower(coalesce((select auth.jwt() ->> 'email'), '')) IN (
      'spam84158@gmail.com',
      'mael91420@gmail.com',
      'halowedyuiiirei@gmail.com'
    )
    OR coalesce((
      SELECT bool_and(p.status = 'approved')
      FROM public.proofs p
      WHERE p.user_id = (select auth.uid())
        AND p.created_at = (
          SELECT max(q.created_at)
          FROM public.proofs q
          WHERE q.user_id = (select auth.uid())
        )
    ), false);
$$;

REVOKE ALL ON FUNCTION public.predictorwin_has_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.predictorwin_has_access() TO authenticated;

COMMIT;
