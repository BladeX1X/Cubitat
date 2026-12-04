import migrationSql from '../supabase/migrations/20261204100000_allow_owner_service_material_delete.sql?raw'
import { describe, expect, it } from 'vitest'

describe('service and material owner deletion migration', () => {
  it('limits deletes to authenticated owners through row-level security', () => {
    expect(migrationSql).toMatch(/home_service_providers_owner_delete[\s\S]*?FOR DELETE TO authenticated[\s\S]*?owner_id = \(SELECT auth\.uid\(\)\)/i)
    expect(migrationSql).toMatch(/material_listings_owner_delete[\s\S]*?FOR DELETE TO authenticated[\s\S]*?owner_id = \(SELECT auth\.uid\(\)\)/i)
    expect(migrationSql).toMatch(/REVOKE DELETE ON TABLE public\.home_service_providers,[\s\S]*?public\.material_listings FROM PUBLIC, anon, authenticated/i)
    expect(migrationSql).toMatch(/GRANT DELETE ON TABLE public\.home_service_providers,[\s\S]*?public\.material_listings TO authenticated/i)
    expect(migrationSql).toMatch(/home_service_profiles_owner_delete_unreferenced ON storage\.objects[\s\S]*?FOR DELETE TO authenticated[\s\S]*?bucket_id = 'home-service-profiles'[\s\S]*?storage\.foldername\(name\).*?auth\.uid[\s\S]*?NOT EXISTS/i)
  })
})
