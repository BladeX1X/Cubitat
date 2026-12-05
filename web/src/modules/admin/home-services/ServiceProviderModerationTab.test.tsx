import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ServiceProviderModerationTab } from './ServiceProviderModerationTab'

const mocks = vi.hoisted(() => ({ query: { select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn() }, from: vi.fn(), storageFrom: vi.fn(), createSignedUrls: vi.fn(), rpc: vi.fn(), setStatus: vi.fn() }))
vi.mock('../../../shared/lib/supabaseClient', () => ({ supabase: { from: mocks.from, rpc: mocks.rpc, storage: { from: mocks.storageFrom } } }))
vi.mock('../../../shared/lib/logger', () => ({ logSafeEvent: vi.fn(), sanitizeErrorReason: vi.fn(() => 'test') }))

const photoPath = '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.webp'

describe('ServiceProviderModerationTab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.query.select.mockReturnValue(mocks.query)
    mocks.query.eq.mockImplementation((_column: string, status: string) => { mocks.setStatus(status); return mocks.query })
    mocks.query.order.mockReturnValue(mocks.query)
    mocks.query.range.mockImplementation(async () => ({ data: mocks.setStatus.mock.calls.at(-1)?.[0] === 'published' ? [] : [{
      id: '33333333-3333-4333-8333-333333333333', display_name: 'Servicio de plomería', category: 'plomeria',
      description: 'Reparaciones de tuberías y llaves en el hogar.', province: 'Holguín', municipalities: ['Gibara'],
      gallery_urls: [photoPath], status: 'pending_review', created_at: '2026-12-02T10:00:00Z', updated_at: '2026-12-03T10:00:00Z',
    }], error: null }))
    mocks.from.mockReturnValue({ select: mocks.query.select })
    mocks.storageFrom.mockReturnValue({ createSignedUrls: mocks.createSignedUrls })
    mocks.createSignedUrls.mockResolvedValue({ data: [{ path: photoPath, signedUrl: 'https://signed.example/photo?token=short' }], error: null })
  })

  it('shows service coverage and signs private profile photos for moderation', async () => {
    render(<ServiceProviderModerationTab />)
    expect(await screen.findByText('Gibara')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Foto 1 de Servicio de plomería' })).toHaveAttribute('src', 'https://signed.example/photo?token=short')
    expect(mocks.query.select).toHaveBeenCalledWith('id, display_name, category, description, province, municipalities, gallery_urls, status, created_at, updated_at')
    expect(mocks.createSignedUrls).toHaveBeenCalledWith([photoPath], 300)
  })

  it('filters profiles by state while retaining the original moderation action', async () => {
    render(<ServiceProviderModerationTab />)
    expect(await screen.findByText('Servicio de plomería')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Publicadas (0)' }))
    expect(screen.getByText('No hay perfiles que coincidan')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Pendientes (1)' }))
    expect(screen.getByRole('button', { name: 'Aprobar' })).toBeInTheDocument()
  })

  it('loads pending profiles beyond the first hundred while limiting published profiles to one page', async () => {
    const makeRow = (id: string, status: string) => ({
      id, display_name: `Servicio ${id}`, category: 'plomeria', description: 'Prueba', province: 'Holguín',
      municipalities: [], gallery_urls: [], status, created_at: '2026-12-02T10:00:00Z', updated_at: '2026-12-03T10:00:00Z',
    })
    mocks.query.range.mockReset()
    mocks.query.range
      .mockResolvedValueOnce({ data: Array.from({ length: 100 }, (_, index) => makeRow(`pending-${index}`, 'pending_review')), error: null })
      .mockResolvedValueOnce({ data: [makeRow('pending-100', 'pending_review')], error: null })
      .mockResolvedValueOnce({ data: Array.from({ length: 100 }, (_, index) => makeRow(`published-${index}`, 'published')), error: null })

    render(<ServiceProviderModerationTab />)

    expect(await screen.findByRole('button', { name: 'Pendientes (101)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publicadas (100)' })).toBeInTheDocument()
    expect(mocks.query.range.mock.calls).toEqual([[0, 99], [100, 199], [0, 99]])
  })
})
