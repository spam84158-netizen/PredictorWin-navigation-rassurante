-- Allow authenticated admins to publish notifications through the user-scoped client.
-- The admin identity is checked against the verified Supabase JWT email.
BEGIN;
GRANT INSERT ON public.predictorwin_notifications TO authenticated;
DROP POLICY IF EXISTS predictorwin_notifications_admin_insert ON public.predictorwin_notifications;
CREATE POLICY predictorwin_notifications_admin_insert
  ON public.predictorwin_notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    public.predictorwin_is_admin()
    AND lower(created_by) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
COMMIT;
