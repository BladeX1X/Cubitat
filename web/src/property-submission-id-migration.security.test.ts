import { describe, expect, it } from 'vitest'
import migrationSql from '../supabase/migrations/20261203110000_allow_owner_property_submission_id.sql?raw'
import ownerWriteSql from '../supabase/migrations/20261026234000_restrict_property_owner_internal_writes.sql?raw'
import ownerInsertPolicySql from '../supabase/migrations/20260708000000_restrict_ai_moderation_statuses.sql?raw'
import publishPageSource from './pages/publish/PublishPage.tsx?raw'

describe('stable property submission ID migration security contract', () => {
  it('grants only ID insertion to authenticated owners', () => {
    expect(migrationSql).toMatch(/GRANT INSERT\s*\(id\) ON TABLE public\.properties TO authenticated/i)
    expect(migrationSql).not.toMatch(/GRANT INSERT ON TABLE public\.properties/i)
    expect(migrationSql).not.toMatch(/TO anon|TO PUBLIC/i)
    expect(ownerInsertPolicySql).toMatch(/Users can insert their own properties[\s\S]*WITH CHECK\s*\([\s\S]*auth\.uid\(\)\s*=\s*user_id[\s\S]*status IN/i)
  })

  it('keeps internal property fields out of the owner insert grant', () => {
    expect(ownerWriteSql).toMatch(/GRANT INSERT\s*\(([\s\S]*?)\) ON TABLE public\.properties TO authenticated/i)
    const ownerColumns = ownerWriteSql.match(/GRANT INSERT\s*\(([\s\S]*?)\) ON TABLE public\.properties TO authenticated/i)?.[1] ?? ''
    expect(ownerColumns).not.toMatch(/\bid\b/)
    expect(ownerColumns).not.toMatch(/\b(badge|cover_tone|created_at|updated_at|view_count|phone_clicks_count|whatsapp_clicks_count)\b/)
    expect(ownerWriteSql).toContain('guard_property_owner_internal_fields_trigger')
  })

  it('keeps the client submission ID stable for retry idempotency', () => {
    expect(publishPageSource).toContain('.insert({ ...propertyPayload, id: submissionId, user_id: user.id })')
    expect(publishPageSource).toContain(".eq('id', submissionId)")
    expect(ownerInsertPolicySql).toContain('Users can insert their own properties')
  })
})
