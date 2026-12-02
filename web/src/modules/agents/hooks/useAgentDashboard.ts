import { useEffect, useState } from 'react'
import { logSafeEvent, sanitizeErrorReason } from '../../../shared/lib/logger'
import { loadAgentEligibility } from '../agentDashboardRepository'

export type AgentStatusFilter = 'all' | 'published' | 'paused'

export function useAgentDashboard(userId: string) {
  const [loading, setLoading] = useState(true)
  const [userRole, setUserRole] = useState<string | undefined>()
  const [isVerifiedAgent, setIsVerifiedAgent] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [reloadSequence, setReloadSequence] = useState(0)

  useEffect(() => {
    let active = true

    async function loadAccess() {
      setLoading(true)
      setLoadError(false)
      try {
        const eligibility = await loadAgentEligibility(userId)
        if (!active) return
        setUserRole(eligibility.role)
        setIsVerifiedAgent(eligibility.isVerifiedAgent)
      } catch (error) {
        logSafeEvent({ module: 'agent_dashboard', action: 'load_agent_access', level: 'error', code: sanitizeErrorReason(error) })
        if (active) setLoadError(true)
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadAccess()
    return () => { active = false }
  }, [userId, reloadSequence])

  return {
    loading,
    loadError,
    retry: () => setReloadSequence((current) => current + 1),
    userRole,
    isVerifiedAgent,
  }
}
