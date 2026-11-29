-- Expose referenced material photo paths only to admins in the moderation queue.
-- Storage remains private; the admin client signs these paths under the existing
-- material_photos_admin_aal2 SELECT policy.
BEGIN;

DROP FUNCTION IF EXISTS public.get_admin_material_moderation_queue();

CREATE FUNCTION public.get_admin_material_moderation_queue()
RETURNS TABLE (
  id uuid,
  title text,
  category text,
  description text,
  province text,
  status text,
  created_at timestamptz,
  photo_urls text[]
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
BEGIN
  IF NOT public.is_admin_aal2() THEN
    RAISE EXCEPTION 'admin_aal2_required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT listing.id, listing.title, listing.category,
    listing.description, listing.province, listing.status, listing.created_at,
    coalesce(listing.photo_urls, '{}'::text[])
  FROM public.material_listings listing
  WHERE listing.status IN ('pending_review', 'published')
  ORDER BY (listing.status = 'pending_review') DESC, listing.created_at ASC
  LIMIT 100;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_material_moderation_queue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_material_moderation_queue() TO authenticated;

COMMIT;
