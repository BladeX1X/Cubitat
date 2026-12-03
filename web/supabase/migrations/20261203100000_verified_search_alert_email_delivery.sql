-- Prevent an activation from sending the historical backlog, and restrict
-- future search-alert emails to recipients with approved identity verification.
UPDATE public.notifications
SET email_delivery_status = 'not_applicable',
    email_last_attempt_at = NULL
WHERE event_key LIKE 'search-alert:%'
  AND email_delivery_status IN ('pending', 'processing');

CREATE OR REPLACE FUNCTION public.prepare_search_alert_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.event_key LIKE 'search-alert:%'
    AND EXISTS (
      SELECT 1
      FROM public.profiles AS profile
      WHERE profile.id = NEW.user_id
        AND profile.verification_status = 'verified'
    ) THEN
    NEW.email_delivery_status := 'pending';
  ELSIF NEW.event_key LIKE 'search-alert:%' THEN
    NEW.email_delivery_status := 'not_applicable';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prepare_search_alert_email()
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.prepare_search_alert_email() IS
  'Queues search-alert email only for verified recipients; in-app notifications remain available to all alert owners.';

-- Return the existing internal notification destination so the email links to
-- the matching property instead of sending every recipient to generic results.
DROP FUNCTION public.claim_pending_alert_emails(integer);

CREATE FUNCTION public.claim_pending_alert_emails(p_limit integer DEFAULT 50)
RETURNS TABLE (id uuid, user_id uuid, title text, message text, action_path text, email_attempts integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  RETURN QUERY
  WITH candidates AS (
    SELECT n.id
    FROM public.notifications AS n
    WHERE (n.email_delivery_status = 'pending'
      OR (n.email_delivery_status = 'processing'
        AND n.email_last_attempt_at < now() - interval '30 minutes'))
      AND n.email_attempts < 3
    ORDER BY n.created_at
    FOR UPDATE SKIP LOCKED
    LIMIT LEAST(GREATEST(p_limit, 1), 50)
  )
  UPDATE public.notifications AS n
  SET email_delivery_status = 'processing',
      email_attempts = n.email_attempts + 1,
      email_last_attempt_at = now()
  FROM candidates
  WHERE n.id = candidates.id
  RETURNING n.id, n.user_id, n.title, n.message, n.action_path, n.email_attempts;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_pending_alert_emails(integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_pending_alert_emails(integer) TO service_role;

NOTIFY pgrst, 'reload schema';
