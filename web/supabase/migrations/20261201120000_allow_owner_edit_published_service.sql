-- Let an owner edit a published service profile. Edits always return the
-- listing to moderation so changed content is not republished without review.
CREATE OR REPLACE FUNCTION public.update_home_service_provider(
  p_id uuid, p_display_name text, p_category text, p_description text,
  p_province text, p_municipalities text[], p_phone text, p_whatsapp text,
  p_gallery_urls text[], p_coordinates jsonb
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'authentication_required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.home_service_providers provider
    SET display_name = btrim(p_display_name), category = p_category,
        description = btrim(p_description), province = btrim(p_province),
        municipalities = coalesce(p_municipalities, '{}'), phone = p_phone,
        whatsapp = p_whatsapp, gallery_urls = coalesce(p_gallery_urls, '{}'),
        coordinates = p_coordinates, updated_at = now(),
        status = 'pending_review'
    WHERE provider.id = p_id AND provider.owner_id = (SELECT auth.uid())
      AND provider.status IN ('pending_review', 'rejected', 'paused', 'published');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'service_profile_not_editable' USING ERRCODE = '42501';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.update_home_service_provider(
  uuid, text, text, text, text, text[], text, text, text[], jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_home_service_provider(
  uuid, text, text, text, text, text[], text, text, text[], jsonb
) TO authenticated;
