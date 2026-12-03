import { describe, expect, it } from 'vitest'
import migrationSql from '../supabase/migrations/20261203130000_grant_alert_email_profile_verification_read.sql?raw'

describe('alert email profile verification read grant', () => {
  it('grants only the verification status column to the server role', () => {
    expect(migrationSql).toMatch(/GRANT SELECT\s*\(verification_status\)\s*ON TABLE public\.profiles\s*TO service_role/i)
    expect(migrationSql).not.toMatch(/TO\s+(PUBLIC|anon|authenticated)/i)
    expect(migrationSql).not.toMatch(/GRANT SELECT ON TABLE public\.profiles/i)
  })
})
