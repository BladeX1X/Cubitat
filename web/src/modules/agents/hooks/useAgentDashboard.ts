import { useEffect, useState } from 'react'
import { logSafeEvent, sanitizeErrorReason } from '../../../shared/lib/logger'
import { loadAgentEligibility } from '../agentDashboardRepository'
import { clearAgentEligibilitySnapshot, readAgentEligibilitySnapshot, saveAgentEligibilitySnapshot } from '../agentEligibilityCache'

export type AgentStatusFilter = 'all' | 'published' | 'paused'

export function useAgentDashboard(userId: string) {
  const [access, setAccess] = useState(() => {
    const eligibility = readAgentEligibilitySnapshot(userId)
    return { userId, eligibility, checking: !eligibility, loadError: false, refreshError: false }
  })
  const [reloadSequence, setReloadSequence] = useState(0)

  const accessIsCurrent = access.userId === userId
  const eligibility = accessIsCurrent ? access.eligibility : readAgentEligibilitySnapshot(userId)
  const loading = !accessIsCurrent || (access.checking && !eligibility)
  const loadError = accessIsCurrent && access.loadError
  const refreshError = accessIsCurrent && access.refreshError

  useEffect(() => {
    let active = true
    const cachedEligibility = readAgentEligibilitySnapshot(userId)

    setAccess((current) => current.userId === userId
      ? { ...current, eligibility: current.eligibility ?? cachedEligibility, checking: !current.eligibility && !cachedEligibility, loadError: false, refreshError: false }
      : { userId, eligibility: cachedEligibility, checking: !cachedEligibility, loadError: false, refreshError: false })

    async function loadAccess() {
      try {
        const nextEligibility = await loadAgentEligibility(userId)
        if (!active) return
        if (nextEligibility.isVerifiedAgent) saveAgentEligibilitySnapshot(userId, nextEligibility)
        else clearAgentEligibilitySnapshot(userId)
        setAccess({ userId, eligibility: nextEligibility, checking: false, loadError: false, refreshError: false })
      } catch (error) {
        logSafeEvent({ module: 'agent_dashboard', action: 'load_agent_access', level: 'error', code: sanitizeErrorReason(error) })
        if (active) {
          setAccess((current) => {
            const hasCachedAccess = current.userId === userId && current.eligibility?.isVerifiedAgent === true
            return {
              userId,
              eligibility: hasCachedAccess ? current.eligibility : null,
              checking: false,
              loadError: !hasCachedAccess,
              refreshError: hasCachedAccess,
            }
          })
        }
      }
    }

    void loadAccess()
    return () => { active = false }
  }, [userId, reloadSequence])

  return {
    loading,
    loadError,
    refreshError,
    retry: () => setReloadSequence((current) => current + 1),
    userRole: eligibility?.role,
    isVerifiedAgent: eligibility?.isVerifiedAgent === true,
  }
}
