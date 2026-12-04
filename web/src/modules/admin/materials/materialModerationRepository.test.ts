import { beforeEach, describe, expect, it, vi } from 'vitest'

const { from, query, storageFrom, createSignedUrls } = vi.hoisted(() => ({
  from: vi.fn(), query: { select: vi.fn(), in: vi.fn(), order: vi.fn(), limit: vi.fn() }, storageFrom: vi.fn(), createSignedUrls: vi.fn(),
}))

vi.mock('../../../shared/lib/supabaseClient', () => ({
  supabase: { from, storage: { from: storageFrom } },
}))
vi.mock('../../../shared/lib/logger', () => ({ logSafeEvent: vi.fn(), sanitizeErrorReason: vi.fn(() => 'test') }))

import { fetchMaterialModerationQueue } from './materialModerationRepository'

describe('fetchMaterialModerationQueue', () => {
  const listingId = '22222222-2222-4222-8222-222222222222'
  const path = `11111111-1111-4111-8111-111111111111/${listingId}/33333333-3333-4333-8333-333333333333.webp`

  beforeEach(() => {
    vi.clearAllMocks()
    query.select.mockReturnValue(query)
    query.in.mockReturnValue(query)
    query.order.mockReturnValue(query)
    query.limit.mockResolvedValue({ data: [{
      id: listingId, title: 'Anuncio QA', category: 'cemento', description: 'Prueba',
      price: 25, currency: 'CUP', province: 'La Habana', municipality: 'Playa', availability: 'limited',
      status: 'pending_review', created_at: '2026-11-29T00:00:00Z', updated_at: '2026-11-30T00:00:00Z', photo_urls: [path],
    }], error: null })
    from.mockReturnValue({ select: query.select })
    storageFrom.mockReturnValue({ createSignedUrls })
    createSignedUrls.mockResolvedValue({ data: [{ path, signedUrl: 'https://signed.example/photo?token=temporary' }], error: null })
  })

  it('signs only canonical photos belonging to each returned listing', async () => {
    const result = await fetchMaterialModerationQueue()

    expect(from).toHaveBeenCalledWith('material_listings')
    expect(query.select).toHaveBeenCalledWith('id, title, category, description, price, currency, province, municipality, availability, photo_urls, status, created_at, updated_at')
    expect(query.in).toHaveBeenCalledWith('status', ['pending_review', 'published'])
    expect(query.order).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(storageFrom).toHaveBeenCalledWith('material-listings')
    expect(createSignedUrls).toHaveBeenCalledWith([path], 300)
    expect(result[0]).toMatchObject({
      photoCount: 1, photos: ['https://signed.example/photo?token=temporary'],
      price: 25, currency: 'CUP', municipality: 'Playa', availability: 'limited',
      createdAt: '2026-11-29T00:00:00Z', updatedAt: '2026-11-30T00:00:00Z',
    })
  })

  it('does not sign arbitrary URLs or paths belonging to another listing', async () => {
    query.limit.mockResolvedValueOnce({ data: [{
      id: listingId, title: 'Anuncio QA', category: 'cemento', description: 'Prueba',
      price: 25, currency: 'CUP', province: 'La Habana', municipality: 'Playa', availability: 'limited',
      status: 'pending_review', created_at: '2026-11-29T00:00:00Z',
      photo_urls: [path, 'https://external.example/photo.jpg', `11111111-1111-4111-8111-111111111111/44444444-4444-4444-8444-444444444444/33333333-3333-4333-8333-333333333333.webp`],
    }], error: null })

    await fetchMaterialModerationQueue()

    expect(createSignedUrls).toHaveBeenCalledWith([path], 300)
  })

  it('keeps the moderation queue usable when a photo cannot be signed', async () => {
    createSignedUrls.mockResolvedValueOnce({ data: null, error: new Error('denied') })

    const result = await fetchMaterialModerationQueue()

    expect(result[0]).toMatchObject({ title: 'Anuncio QA', photoCount: 1, photos: [] })
  })
})
