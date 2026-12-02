import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadAgentEligibility } from '../agentDashboardRepository'
import { readAgentEligibilitySnapshot, saveAgentEligibilitySnapshot } from '../agentEligibilityCache'
import { useAgentDashboard } from './useAgentDashboard'

vi.mock('../agentDashboardRepository', () => ({
  loadAgentEligibility: vi.fn(),
}))

describe('useAgentDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    vi.mocked(loadAgentEligibility).mockResolvedValue({ role: 'agent', isVerifiedAgent: true })
  })

  it('shows the last verified access immediately while the server rechecks it', () => {
    saveAgentEligibilitySnapshot('agent-1', { role: 'agent', isVerifiedAgent: true })
    vi.mocked(loadAgentEligibility).mockReturnValue(new Promise(() => {}))

    const { result } = renderHook(() => useAgentDashboard('agent-1'))

    expect(result.current.loading).toBe(false)
    expect(result.current.isVerifiedAgent).toBe(true)
    expect(result.current.userRole).toBe('agent')
  })

  it('keeps cached access visible after a temporary verification failure', async () => {
    saveAgentEligibilitySnapshot('agent-1', { role: 'agent', isVerifiedAgent: true })
    vi.mocked(loadAgentEligibility).mockRejectedValue(new Error('temporary failure'))

    const { result } = renderHook(() => useAgentDashboard('agent-1'))

    await waitFor(() => expect(result.current.refreshError).toBe(true))
    expect(result.current.loading).toBe(false)
    expect(result.current.loadError).toBe(false)
    expect(result.current.isVerifiedAgent).toBe(true)
    expect(readAgentEligibilitySnapshot('agent-1')?.isVerifiedAgent).toBe(true)
  })

  it('removes cached access when the server revokes agent eligibility', async () => {
    saveAgentEligibilitySnapshot('agent-1', { role: 'agent', isVerifiedAgent: true })
    vi.mocked(loadAgentEligibility).mockResolvedValue({ role: 'buyer', isVerifiedAgent: false })

    const { result } = renderHook(() => useAgentDashboard('agent-1'))

    await waitFor(() => expect(result.current.isVerifiedAgent).toBe(false))
    expect(result.current.userRole).toBe('buyer')
    expect(readAgentEligibilitySnapshot('agent-1')).toBeNull()
  })

  it('loads only the access fields required for the agent panel', async () => {
    const { result } = renderHook(() => useAgentDashboard('agent-1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.isVerifiedAgent).toBe(true)
    expect(result.current.userRole).toBe('agent')
    expect(loadAgentEligibility).toHaveBeenCalledWith('agent-1')
  })

  it('exposes a safe load error and finishes loading', async () => {
    vi.mocked(loadAgentEligibility).mockRejectedValue(new Error('private backend details'))
    const { result } = renderHook(() => useAgentDashboard('agent-1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.loadError).toBe(true)
  })

  it('retries a transient profile error', async () => {
    vi.mocked(loadAgentEligibility)
      .mockRejectedValueOnce(new Error('temporary failure'))
      .mockResolvedValueOnce({ role: 'agent', isVerifiedAgent: true })
    const { result } = renderHook(() => useAgentDashboard('agent-1'))
    await waitFor(() => expect(result.current.loadError).toBe(true))

    await act(async () => result.current.retry())
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.loadError).toBe(false)
    expect(result.current.isVerifiedAgent).toBe(true)
    expect(loadAgentEligibility).toHaveBeenCalledTimes(2)
  })
})
