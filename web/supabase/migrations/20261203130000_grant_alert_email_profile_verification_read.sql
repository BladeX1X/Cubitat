-- The alert email dispatcher rechecks KYC status before sending. Keep this
-- private profile field readable only by the server-side service role.
GRANT SELECT (verification_status)
  ON TABLE public.profiles
  TO service_role;
