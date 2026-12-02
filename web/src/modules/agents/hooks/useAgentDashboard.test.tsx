import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadAgentEligibility } from '../agentDashboardRepository'
import { useAgentDashboard } from './useAgentDashboard'

vi.mock('../agentDashboardRepository', () => ({
  loadAgentEligibility: vi.fn(),
}))

describe('useAgentDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(loadAgentEligibility).mockResolvedValue({ role: 'agent', isVerifiedAgent: true })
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
