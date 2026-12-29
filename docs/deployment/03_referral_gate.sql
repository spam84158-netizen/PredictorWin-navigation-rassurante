-- Referral access gate: five confirmed accounts per referrer.
BEGIN;
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_code text,
  ADD COLUMN IF NOT EXISTS referred_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.profiles
  ALTER COLUMN referral_code SET DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
UPDATE public.profiles SET referral_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)) WHERE referral_code IS NULL;
ALTER TABLE public.profiles ALTER COLUMN referral_code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_referral_code_uidx ON public.profiles(referral_code);
CREATE INDEX IF NOT EXISTS profiles_referred_by_idx ON public.profiles(referred_by);
CREATE OR REPLACE FUNCTION public.predictorwin_create_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE referrer uuid;
DECLARE code text;
BEGIN
  code := upper(trim(coalesce(NEW.raw_user_meta_data ->> 'referral_code', '')));
  INSERT INTO public.profiles(id, display_name)
    VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data ->> 'full_name', ''),100))
    ON CONFLICT (id) DO NOTHING;
  IF code <> '' THEN
    SELECT id INTO referrer FROM public.profiles WHERE referral_code = code AND id <> NEW.id LIMIT 1;
    IF referrer IS NOT NULL THEN
      UPDATE public.profiles SET referred_by = referrer WHERE id = NEW.id AND referred_by IS NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION public.predictorwin_claim_referral_code(p_code text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE referrer uuid;
BEGIN
  IF auth.uid() IS NULL OR length(trim(coalesce(p_code,''))) < 5 THEN RETURN false; END IF;
  SELECT id INTO referrer FROM public.profiles
    WHERE referral_code = upper(trim(p_code)) AND id <> auth.uid() LIMIT 1;
  IF referrer IS NULL THEN RETURN false; END IF;
  UPDATE public.profiles SET referred_by = referrer
    WHERE id = auth.uid() AND referred_by IS NULL;
  RETURN FOUND;
END;
$$;
CREATE OR REPLACE FUNCTION public.predictorwin_referral_status()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'referral_code', p.referral_code,
    'referral_count', (
      SELECT count(*) FROM public.profiles invited
      JOIN auth.users u ON u.id = invited.id
      WHERE invited.referred_by = p.id AND u.email_confirmed_at IS NOT NULL
    )
  )
  FROM public.profiles p WHERE p.id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.predictorwin_claim_referral_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.predictorwin_claim_referral_code(text) TO authenticated;
REVOKE ALL ON FUNCTION public.predictorwin_referral_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.predictorwin_referral_status() TO authenticated;
COMMIT;
