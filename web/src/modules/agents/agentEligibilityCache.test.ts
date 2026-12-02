import { beforeEach, describe, expect, it } from 'vitest'
import { clearAgentEligibilitySnapshot, readAgentEligibilitySnapshot, saveAgentEligibilitySnapshot } from './agentEligibilityCache'

describe('agentEligibilityCache', () => {
  beforeEach(() => window.localStorage.clear())

  it('restores only a verified agent snapshot for the matching user', () => {
    saveAgentEligibilitySnapshot('agent-1', { role: 'agent', isVerifiedAgent: true })

    expect(readAgentEligibilitySnapshot('agent-1')).toEqual({ role: 'agent', isVerifiedAgent: true })
    expect(readAgentEligibilitySnapshot('agent-2')).toBeNull()
  })

  it('does not cache ineligible roles or unverified accounts', () => {
    saveAgentEligibilitySnapshot('buyer-1', { role: 'buyer', isVerifiedAgent: false })
    saveAgentEligibilitySnapshot('pending-1', { role: 'agent', isVerifiedAgent: false })

    expect(readAgentEligibilitySnapshot('buyer-1')).toBeNull()
    expect(readAgentEligibilitySnapshot('pending-1')).toBeNull()
  })

  it('rejects malformed or outdated snapshots and clears a revoked eligibility', () => {
    window.localStorage.setItem('cubitat_agent_eligibility:agent-1', JSON.stringify({ version: 0, eligibility: { role: 'agent', isVerifiedAgent: true } }))
    expect(readAgentEligibilitySnapshot('agent-1')).toBeNull()

    saveAgentEligibilitySnapshot('agent-1', { role: 'agent', isVerifiedAgent: true })
    clearAgentEligibilitySnapshot('agent-1')
    expect(readAgentEligibilitySnapshot('agent-1')).toBeNull()
  })
})
