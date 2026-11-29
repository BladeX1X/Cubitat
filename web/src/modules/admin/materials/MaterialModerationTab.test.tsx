import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MaterialModerationTab } from './MaterialModerationTab'

const mocks = vi.hoisted(() => ({ fetchQueue: vi.fn(), rpc: vi.fn() }))
vi.mock('./materialModerationRepository', () => ({ fetchMaterialModerationQueue: mocks.fetchQueue }))
vi.mock('../../../shared/lib/supabaseClient', () => ({ supabase: { rpc: mocks.rpc } }))
vi.mock('../../../shared/lib/logger', () => ({ logSafeEvent: vi.fn(), sanitizeErrorReason: vi.fn(() => 'test') }))

describe('MaterialModerationTab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetchQueue.mockResolvedValue([{
      id: '22222222-2222-4222-8222-222222222222', title: 'Material de prueba',
      category: 'cemento', description: 'Descripción del anuncio', province: 'La Habana',
      status: 'pending_review', created_at: '2026-11-29T00:00:00Z', photoCount: 1,
      photos: ['https://signed.example/photo?token=short'],
    }])
  })

  it('shows private listing photos to moderators with a short lived link', async () => {
    render(<MaterialModerationTab />)

    const image = await screen.findByRole('img', { name: 'Foto 1 de Material de prueba' })
    expect(image).toHaveAttribute('src', 'https://signed.example/photo?token=short')
    expect(screen.getByRole('link', { name: 'Abrir foto 1 de Material de prueba' })).toHaveAttribute('rel', 'noreferrer')
  })

  it('distinguishes listings without photos', async () => {
    mocks.fetchQueue.mockResolvedValueOnce([{
      id: '44444444-4444-4444-8444-444444444444', title: 'Sin fotos',
      category: 'cemento', description: 'Descripción', province: 'Matanzas',
      status: 'pending_review', created_at: '2026-11-29T00:00:00Z', photoCount: 0, photos: [],
    }])
    render(<MaterialModerationTab />)

    expect(await screen.findByText('Este anuncio no tiene fotos.')).toBeInTheDocument()
  })
})
