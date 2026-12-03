-- Allow an authenticated owner to supply the stable ID for an idempotent
-- property submission. RLS still restricts inserts to the authenticated owner.
-- No other internal columns are granted by this migration.

GRANT INSERT (id) ON TABLE public.properties TO authenticated;
