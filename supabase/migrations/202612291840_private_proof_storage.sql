-- Keep submitted proofs private and enforce the same upload limits in Storage.
BEGIN;
UPDATE storage.buckets
SET public = false,
    file_size_limit = 52428800,
    allowed_mime_types = ARRAY[
      'image/jpeg','image/png','image/webp',
      'video/mp4','video/webm','video/quicktime'
    ]::text[]
WHERE id = 'proofs';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='proofs') THEN
    RAISE EXCEPTION 'Bucket proofs introuvable';
  END IF;
END $$;
COMMIT;
