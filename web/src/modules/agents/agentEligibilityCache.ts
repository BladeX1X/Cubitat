import type { AgentEligibility } from './agentDashboardRepository'

const CACHE_VERSION = 1
const CACHE_PREFIX = 'cubitat_agent_eligibility:'

function isEligibleSnapshot(value: unknown): value is AgentEligibility {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<AgentEligibility>
  return (candidate.role === 'agent' || candidate.role === 'admin') && candidate.isVerifiedAgent === true
}

export function readAgentEligibilitySnapshot(userId: string): AgentEligibility | null {
  if (!userId || typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${userId}`)
    if (!raw) return null
    const snapshot = JSON.parse(raw) as { version?: unknown; eligibility?: unknown }
    return snapshot.version === CACHE_VERSION && isEligibleSnapshot(snapshot.eligibility)
      ? { role: snapshot.eligibility.role, isVerifiedAgent: true }
      : null
  } catch {
    return null
  }
}

export function saveAgentEligibilitySnapshot(userId: string, eligibility: AgentEligibility) {
  if (!userId || typeof window === 'undefined' || !isEligibleSnapshot(eligibility)) return
  try {
    window.localStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify({ version: CACHE_VERSION, eligibility }))
  } catch { /* Cached access is optional; the server remains authoritative. */ }
}

export function clearAgentEligibilitySnapshot(userId: string) {
  if (!userId || typeof window === 'undefined') return
  try { window.localStorage.removeItem(`${CACHE_PREFIX}${userId}`) } catch { /* Session exit must not fail because local storage is unavailable. */ }
}
