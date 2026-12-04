-- Run after 20261204100000_allow_owner_service_material_delete.sql.
\set ON_ERROR_STOP on
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(8);

SELECT ok(
  has_table_privilege('authenticated', 'public.home_service_providers', 'DELETE'),
  'authenticated users have the narrowly scoped service delete privilege'
);
SELECT ok(
  has_table_privilege('authenticated', 'public.material_listings', 'DELETE'),
  'authenticated users have the narrowly scoped material delete privilege'
);
SELECT ok(
  NOT has_table_privilege('anon', 'public.home_service_providers', 'DELETE')
    AND NOT has_table_privilege('anon', 'public.material_listings', 'DELETE'),
  'anonymous clients cannot delete marketplace announcements'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
    AND tablename = 'home_service_providers' AND policyname = 'home_service_providers_owner_delete'
    AND cmd = 'DELETE' AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%owner_id%' AND qual ILIKE '%auth.uid%'),
  'service deletion is restricted by row-level ownership policy'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
    AND tablename = 'material_listings' AND policyname = 'material_listings_owner_delete'
    AND cmd = 'DELETE' AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%owner_id%' AND qual ILIKE '%auth.uid%'),
  'material deletion is restricted by row-level ownership policy'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage'
    AND tablename = 'objects' AND policyname = 'home_service_profiles_owner_delete_unreferenced'
    AND cmd = 'DELETE' AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%home-service-profiles%' AND qual ILIKE '%auth.uid%'
    AND qual ILIKE '%gallery_urls%'),
  'legacy service photos can only be cleaned by their owner when unreferenced'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.home_service_inquiries'::regclass
    AND confrelid = 'public.home_service_providers'::regclass AND confdeltype = 'c')
    AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.home_service_moderation_audit'::regclass
    AND confrelid = 'public.home_service_providers'::regclass AND confdeltype = 'c'),
  'deleting a service also removes dependent inquiries and moderation audit rows'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.material_inquiries'::regclass
    AND confrelid = 'public.material_listings'::regclass AND confdeltype = 'c')
    AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.material_moderation_audit'::regclass
    AND confrelid = 'public.material_listings'::regclass AND confdeltype = 'c'),
  'deleting a material also removes dependent inquiries and moderation audit rows'
);

SELECT * FROM finish();
ROLLBACK;
