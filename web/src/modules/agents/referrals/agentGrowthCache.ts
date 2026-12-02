import type { AgentAcquisitionMetrics } from './agentAcquisitionMetricsRepository'

const CACHE_VERSION = 1
const CACHE_PREFIX = 'cubitat_agent_growth:'

export type AgentGrowthSnapshot = { code: string | null; metrics: AgentAcquisitionMetrics | null }

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

export function readAgentGrowthSnapshot(userId: string): AgentGrowthSnapshot {
  if (!userId || typeof window === 'undefined') return { code: null, metrics: null }
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${userId}`)
    if (!raw) return { code: null, metrics: null }
    const value = JSON.parse(raw) as { version?: number; code?: unknown; metrics?: unknown }
    if (value.version !== CACHE_VERSION) return { code: null, metrics: null }
    const code = typeof value.code === 'string' && /^AG-[0-9A-F]{8}$/i.test(value.code) ? value.code.toUpperCase() : null
    const candidate = value.metrics as Partial<AgentAcquisitionMetrics> | null
    const metrics = candidate && isCount(candidate.registeredUsers)
      && (candidate.paidUsers === null || isCount(candidate.paidUsers))
      ? { registeredUsers: candidate.registeredUsers, paidUsers: candidate.paidUsers }
      : null
    return { code, metrics }
  } catch {
    return { code: null, metrics: null }
  }
}

export function saveAgentGrowthSnapshot(userId: string, patch: Partial<AgentGrowthSnapshot>) {
  if (!userId || typeof window === 'undefined') return
  try {
    const current = readAgentGrowthSnapshot(userId)
    window.localStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify({
      version: CACHE_VERSION,
      code: patch.code === undefined ? current.code : patch.code,
      metrics: patch.metrics === undefined ? current.metrics : patch.metrics,
    }))
  } catch { /* Local storage is optional; the remote data remains available. */ }
}

export function clearAgentGrowthSnapshot(userId: string) {
  if (!userId || typeof window === 'undefined') return
  try { window.localStorage.removeItem(`${CACHE_PREFIX}${userId}`) } catch { /* Logout must not fail because local storage is unavailable. */ }
}
