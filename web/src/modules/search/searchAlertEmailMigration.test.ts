import { describe, expect, it } from 'vitest'
import migrationSql from '../../../supabase/migrations/20261203100000_verified_search_alert_email_delivery.sql?raw'

describe('verified search alert email migration', () => {
  it('queues future alert emails only for owners with verified identity', () => {
    expect(migrationSql).toMatch(/NEW\.event_key\s+LIKE\s+'search-alert:%'[\s\S]*?FROM\s+public\.profiles[\s\S]*?verification_status\s*=\s*'verified'[\s\S]*?email_delivery_status\s*:=\s*'pending'/i)
    expect(migrationSql).toMatch(/ELSIF\s+NEW\.event_key\s+LIKE\s+'search-alert:%'\s+THEN\s+NEW\.email_delivery_status\s*:=\s*'not_applicable'/i)
  })

  it('does not email the backlog of matches created before activation', () => {
    expect(migrationSql).toMatch(/UPDATE\s+public\.notifications\s+SET\s+email_delivery_status\s*=\s*'not_applicable'[\s\S]*?WHERE\s+event_key\s+LIKE\s+'search-alert:%'[\s\S]*?email_delivery_status\s+IN\s*\('pending',\s*'processing'\)/i)
  })

  it('keeps queue claiming restricted to the server role', () => {
    expect(migrationSql).toMatch(/DROP FUNCTION public\.claim_pending_alert_emails\(integer\)[\s\S]*?RETURNS TABLE \(id uuid, user_id uuid, title text, message text, action_path text, email_attempts integer\)/i)
    expect(migrationSql).toMatch(/REVOKE\s+ALL\s+ON\s+FUNCTION\s+public\.claim_pending_alert_emails\(integer\)\s+FROM\s+PUBLIC,\s*anon,\s*authenticated/i)
    expect(migrationSql).toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.claim_pending_alert_emails\(integer\)\s+TO\s+service_role/i)
  })
})
