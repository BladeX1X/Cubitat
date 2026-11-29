import { describe, expect, it } from 'vitest'
import migrationSql from '../supabase/migrations/20261129100000_admin_material_moderation_photos.sql?raw'

describe('admin material moderation photos migration', () => {
  it('returns photo paths only after checking the administrative session', () => {
    expect(migrationSql).toContain('RETURNS TABLE (')
    expect(migrationSql).toContain('photo_urls text[]')
    expect(migrationSql).toContain('IF NOT public.is_admin_aal2() THEN')
    expect(migrationSql).toContain('coalesce(listing.photo_urls,')
  })

  it('keeps the queue RPC unavailable to public roles', () => {
    expect(migrationSql).toMatch(/REVOKE ALL ON FUNCTION public\.get_admin_material_moderation_queue\(\) FROM PUBLIC, anon/i)
    expect(migrationSql).toMatch(/GRANT EXECUTE ON FUNCTION public\.get_admin_material_moderation_queue\(\) TO authenticated/i)
  })
})
