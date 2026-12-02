import { render, screen, act } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { saveAgentEligibilitySnapshot } from '../../modules/agents/agentEligibilityCache'

const { loadAgentEligibility, loadAgentGrowthDashboard } = vi.hoisted(() => ({
  loadAgentEligibility: vi.fn(),
  loadAgentGrowthDashboard: vi.fn(),
}))

vi.mock('../../modules/agents/agentDashboardRepository', () => ({
  loadAgentEligibility,
}))
vi.mock('../../modules/agents/agentGrowthRepository', () => ({ loadAgentGrowthDashboard }))
vi.mock('../../modules/agents/components/AgentGrowthPanel', () => ({
  AgentGrowthPanel: () => {
    void loadAgentGrowthDashboard()
    return <div data-testid="private-growth-panel" />
  },
}))

describe('AgentDashboardPage private panel gate', () => {
  it('waits for eligibility before showing private acquisition data', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_PHASE3_UI_ENABLED', 'true')
    let resolveProfile!: (value: { role: string; isVerifiedAgent: boolean }) => void
    loadAgentEligibility.mockReturnValueOnce(new Promise((resolve) => { resolveProfile = resolve }))
    loadAgentGrowthDashboard.mockResolvedValue({ leads: [], events: [] })

    const { AgentDashboardPage } = await import('./AgentDashboardPage')
    const user = { id: 'buyer-1' } as never
    render(<AgentDashboardPage user={user} />)
    await act(async () => { await Promise.resolve(); await Promise.resolve() })

    expect(screen.queryByTestId('private-growth-panel')).not.toBeInTheDocument()
    expect(loadAgentGrowthDashboard).not.toHaveBeenCalled()

    await act(async () => resolveProfile({ role: 'buyer', isVerifiedAgent: false }))
    expect(await screen.findByRole('alert')).toHaveTextContent('KYC aprobada')
    expect(loadAgentGrowthDashboard).not.toHaveBeenCalled()

    vi.unstubAllEnvs()
  })

  it('shows the user-scoped saved panel immediately while refreshing eligibility', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_PHASE3_UI_ENABLED', 'true')
    saveAgentEligibilitySnapshot('agent-1', { role: 'agent', isVerifiedAgent: true })
    let resolveProfile!: (value: { role: string; isVerifiedAgent: boolean }) => void
    loadAgentEligibility.mockReturnValueOnce(new Promise((resolve) => { resolveProfile = resolve }))
    loadAgentGrowthDashboard.mockResolvedValue({ leads: [], events: [] })

    const { AgentDashboardPage } = await import('./AgentDashboardPage')
    render(<AgentDashboardPage user={{ id: 'agent-1' } as never} />)
    await act(async () => { await Promise.resolve(); await Promise.resolve() })

    expect(screen.getByTestId('private-growth-panel')).toBeInTheDocument()
    expect(loadAgentGrowthDashboard).toHaveBeenCalled()

    await act(async () => resolveProfile({ role: 'buyer', isVerifiedAgent: false }))
    expect(await screen.findByRole('alert')).toHaveTextContent('KYC aprobada')
    expect(screen.queryByTestId('private-growth-panel')).not.toBeInTheDocument()
    expect(window.localStorage.getItem('cubitat_agent_eligibility:agent-1')).toBeNull()

    vi.unstubAllEnvs()
  })
})
