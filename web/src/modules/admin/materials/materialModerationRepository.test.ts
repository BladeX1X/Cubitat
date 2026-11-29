import { beforeEach, describe, expect, it, vi } from 'vitest'

const { rpc, storageFrom, createSignedUrls } = vi.hoisted(() => ({
  rpc: vi.fn(), storageFrom: vi.fn(), createSignedUrls: vi.fn(),
}))

vi.mock('../../../shared/lib/supabaseClient', () => ({
  supabase: { rpc, storage: { from: storageFrom } },
}))
vi.mock('../../../shared/lib/logger', () => ({ logSafeEvent: vi.fn(), sanitizeErrorReason: vi.fn(() => 'test') }))

import { fetchMaterialModerationQueue } from './materialModerationRepository'

describe('fetchMaterialModerationQueue', () => {
  const listingId = '22222222-2222-4222-8222-222222222222'
  const path = `11111111-1111-4111-8111-111111111111/${listingId}/33333333-3333-4333-8333-333333333333.webp`

  beforeEach(() => {
    vi.clearAllMocks()
    storageFrom.mockReturnValue({ createSignedUrls })
    rpc.mockResolvedValue({ data: [{
      id: listingId, title: 'Anuncio QA', category: 'cemento', description: 'Prueba',
      province: 'La Habana', status: 'pending_review', created_at: '2026-11-29T00:00:00Z',
      photo_urls: [path],
    }], error: null })
    createSignedUrls.mockResolvedValue({ data: [{ path, signedUrl: 'https://signed.example/photo?token=temporary' }], error: null })
  })

  it('signs only canonical photos belonging to each returned listing', async () => {
    const result = await fetchMaterialModerationQueue()

    expect(rpc).toHaveBeenCalledWith('get_admin_material_moderation_queue')
    expect(storageFrom).toHaveBeenCalledWith('material-listings')
    expect(createSignedUrls).toHaveBeenCalledWith([path], 300)
    expect(result[0]).toMatchObject({ photoCount: 1, photos: ['https://signed.example/photo?token=temporary'] })
  })

  it('does not sign arbitrary URLs or paths belonging to another listing', async () => {
    rpc.mockResolvedValueOnce({ data: [{
      id: listingId, title: 'Anuncio QA', category: 'cemento', description: 'Prueba',
      province: 'La Habana', status: 'pending_review', created_at: '2026-11-29T00:00:00Z',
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
