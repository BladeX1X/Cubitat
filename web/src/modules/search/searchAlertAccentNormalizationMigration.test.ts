import { describe, expect, it } from 'vitest'
import migrationSql from '../../../supabase/migrations/20261203150000_normalize_search_alert_accents.sql?raw'

describe('search alert accent normalization migration', () => {
  it('normalizes accents and case in both property text and saved query', () => {
    expect(migrationSql).toMatch(/searchable_text\s*:=\s*pg_catalog\.translate\s*\(\s*pg_catalog\.lower\s*\(/i)
    expect(migrationSql).toMatch(/pg_catalog\.translate\s*\(\s*pg_catalog\.lower\s*\(\s*pg_catalog\.btrim\s*\(\s*alert_record\.query\s*\)\s*\)/i)
    expect(migrationSql).toMatch(/'áéíóúüñ'\s*,\s*'aeiouun'/)
  })

  it('keeps substring matching for location and property terms', () => {
    expect(migrationSql).toMatch(/pg_catalog\.strpos\s*\(\s*searchable_text/i)
  })
})
