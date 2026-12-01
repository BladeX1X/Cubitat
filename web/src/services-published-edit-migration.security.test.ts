import { describe, expect, it } from 'vitest'
import migrationSql from '../supabase/migrations/20261201120000_allow_owner_edit_published_service.sql?raw'

describe('published service owner edit migration security contract', () => {
  it('allows only the owner to edit their own profiles and sends edits back to moderation', () => {
    expect(migrationSql).toMatch(/status = 'pending_review'[\s\S]*WHERE provider\.id = p_id AND provider\.owner_id = \(SELECT auth\.uid\(\)\)[\s\S]*provider\.status IN \('pending_review', 'rejected', 'paused', 'published'\)/i)
  })

  it('keeps direct table updates revoked and grants the RPC only to authenticated users', () => {
    expect(migrationSql).toMatch(/REVOKE ALL ON FUNCTION public\.update_home_service_provider\([\s\S]*FROM PUBLIC, anon/i)
    expect(migrationSql).toMatch(/GRANT EXECUTE ON FUNCTION public\.update_home_service_provider\([\s\S]*TO authenticated/i)
    expect(migrationSql).not.toMatch(/GRANT UPDATE ON public\.home_service_providers/i)
  })
})
