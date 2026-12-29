-- Console d'administration : bannissements et notifications.
BEGIN;

CREATE TABLE IF NOT EXISTS public.predictorwin_account_bans (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL DEFAULT '',
  banned_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.predictorwin_account_bans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.predictorwin_account_bans FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.predictorwin_account_bans TO service_role;

CREATE TABLE IF NOT EXISTS public.predictorwin_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  image_url text,
  active boolean NOT NULL DEFAULT true,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT predictorwin_notification_image_https CHECK (
    image_url IS NULL OR (length(image_url) <= 2048 AND image_url ~ '^https://[^/@[:space:]]+[^[:space:]]*$')
  )
);
CREATE INDEX IF NOT EXISTS predictorwin_notifications_active_created_idx
  ON public.predictorwin_notifications(active, created_at DESC);
ALTER TABLE public.predictorwin_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.predictorwin_notifications FROM PUBLIC, anon;
GRANT SELECT ON public.predictorwin_notifications TO authenticated;
GRANT ALL ON public.predictorwin_notifications TO service_role;
DROP POLICY IF EXISTS predictorwin_notifications_read_active ON public.predictorwin_notifications;
CREATE POLICY predictorwin_notifications_read_active ON public.predictorwin_notifications
  FOR SELECT TO authenticated USING (active = true);

COMMIT;
