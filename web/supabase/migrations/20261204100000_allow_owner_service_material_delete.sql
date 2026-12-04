BEGIN;

-- Owners may remove their own marketplace announcements. RLS remains the
-- authority for ownership; no delete access is granted to anonymous clients.
DROP POLICY IF EXISTS home_service_providers_owner_delete
  ON public.home_service_providers;
CREATE POLICY home_service_providers_owner_delete
  ON public.home_service_providers FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS material_listings_owner_delete
  ON public.material_listings;
CREATE POLICY material_listings_owner_delete
  ON public.material_listings FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()));

REVOKE DELETE ON TABLE public.home_service_providers,
  public.material_listings FROM PUBLIC, anon, authenticated;
GRANT DELETE ON TABLE public.home_service_providers,
  public.material_listings TO authenticated;

-- The legacy service-photo bucket is still referenced by existing profiles.
-- Match the current bucket's owner-only, unreferenced-photo cleanup boundary.
DROP POLICY IF EXISTS home_service_profiles_owner_delete_unreferenced ON storage.objects;
CREATE POLICY home_service_profiles_owner_delete_unreferenced ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'home-service-profiles'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND NOT EXISTS (
    SELECT 1 FROM public.home_service_providers provider
    WHERE name = ANY(provider.gallery_urls)
  )
);

COMMIT;
