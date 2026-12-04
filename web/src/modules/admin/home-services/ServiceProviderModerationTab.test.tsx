import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ServiceProviderModerationTab } from './ServiceProviderModerationTab'

const mocks = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  select: vi.fn(),
  filter: vi.fn(),
  order: vi.fn(),
  range: vi.fn(),
  rpc: vi.fn(),
}))

vi.mock('../../../shared/lib/supabaseClient', () => ({
  supabase: {
    from: () => ({ select: mocks.select }),
    rpc: mocks.rpc,
  },
}))
vi.mock('../../../shared/lib/logger', () => ({ logSafeEvent: vi.fn(), sanitizeErrorReason: vi.fn(() => 'test') }))

describe('ServiceProviderModerationTab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.rows = Array.from({ length: 145 }, (_, index) => ({
      id: `provider-${index}`,
      display_name: index === 0 ? 'Perfil recién enviado' : `Perfil ${index}`,
      category: 'plomeria',
      description: 'Perfil de prueba',
      province: 'La Habana',
      status: index === 0 ? 'pending_review' : 'published',
      created_at: new Date(Date.UTC(2026, 11, 4, 12, 0, 0) - index * 1000).toISOString(),
    }))
    mocks.select.mockImplementation(() => ({ in: mocks.filter }))
    mocks.filter.mockImplementation(() => ({ order: mocks.order }))
    mocks.order.mockImplementation(() => ({ range: mocks.range }))
    mocks.range.mockImplementation((from: number, to: number) => Promise.resolve({
      data: mocks.rows.slice(from, to + 1),
      count: mocks.rows.length,
      error: null,
    }))
  })

  it('puts recently submitted profiles first and shows numbered pages for the full queue', async () => {
    render(<ServiceProviderModerationTab />)

    expect(await screen.findByRole('heading', { name: 'Perfil recién enviado' })).toBeInTheDocument()
    expect(mocks.select).toHaveBeenCalledWith(
      'id, display_name, category, description, province, status, created_at',
      { count: 'exact' },
    )
    expect(mocks.order).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(mocks.range).toHaveBeenLastCalledWith(0, 19)
    expect(screen.getByText('Página 1 de 8 (145 perfiles)')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Página 8' }))
    expect(await screen.findByRole('heading', { name: 'Perfil 140' })).toBeInTheDocument()
    expect(mocks.range).toHaveBeenLastCalledWith(140, 159)
    await waitFor(() => expect(screen.getByText('Página 8 de 8 (145 perfiles)')).toBeInTheDocument())
  })
})
