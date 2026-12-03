import { beforeEach, describe, expect, it, vi } from 'vitest'

const { query, from, createSignedUrls, createSignedUrl, getUser, rpc } = vi.hoisted(() => {
  const query = {
    select: vi.fn(), eq: vi.fn(), neq: vi.fn(), order: vi.fn(), range: vi.fn(), or: vi.fn(),
  }
  Object.values(query).forEach((method) => method.mockReturnValue(query))
  return { query, from: vi.fn(() => query), createSignedUrls: vi.fn(), createSignedUrl: vi.fn(), getUser: vi.fn(), rpc: vi.fn() }
})

vi.mock('../../shared/lib/supabaseClient', () => ({ supabase: { auth: { getUser }, rpc, from, storage: { from: () => ({ createSignedUrls, createSignedUrl }) } } }))
vi.mock('../../shared/lib/logger', () => ({ logSafeEvent: vi.fn(), sanitizeErrorReason: vi.fn(() => 'test') }))

import { createOwnedMaterialPhotoPreviews, fetchMaterialListings, fetchMaterialListingsForMap, fetchMyMaterialListings } from './materialRepository'

describe('fetchMaterialListings filters and pagination', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.values(query).filter((method) => typeof method === 'function').forEach((method) => method.mockReturnValue(query))
    query.select.mockReturnValue(query)
    query.range.mockReturnValue(query)
    createSignedUrls.mockResolvedValue({ data: [], error: null })
    createSignedUrl.mockResolvedValue({ data: null, error: null })
    getUser.mockResolvedValue({ data: { user: { id: '11111111-1111-4111-8111-111111111111' } }, error: null })
    rpc.mockResolvedValue({ data: [], error: null })
    Object.assign(query, {
      data: [{ id: '1', slug: 'cemento', title: 'Cemento gris', category: 'cemento', description: 'Cemento para obra', price: 1, currency: 'USD', province: 'La Habana', availability: 'limited', photo_urls: [], updated_at: '2026-11-05T00:00:00Z' }],
      error: null,
      count: 37,
    })
  })

  it('sends search, filters and page range to Supabase and returns the exact total', async () => {
    const result = await fetchMaterialListings({ category: 'cemento', province: 'La Habana', availability: 'limited', search: 'cemento', offset: 24 })

    expect(from).toHaveBeenCalledWith('material_listings')
    expect(query.select).toHaveBeenCalledWith(expect.any(String), { count: 'exact' })
    expect(query.neq).toHaveBeenCalledWith('availability', 'out_of_stock')
    expect(query.eq).toHaveBeenCalledWith('category', 'cemento')
    expect(query.eq).toHaveBeenCalledWith('province', 'La Habana')
    expect(query.eq).toHaveBeenCalledWith('availability', 'limited')
    expect(query.or).toHaveBeenCalledWith('title.ilike.%cemento%,description.ilike.%cemento%')
    expect(query.range).toHaveBeenCalledWith(24, 47)
    expect(result).toMatchObject({ total: 37, items: [{ id: '1', title: 'Cemento gris' }] })
  })

  it('loads every filtered map page with only cover images and public coordinates', async () => {
    const coverPath = 'f7adba7c-367d-42a8-933a-af01f7f9155a/45c8e993-b64a-4d1c-9e58-20ad1a25eb6b/72b35ff4-8507-4950-ab14-ed1d9dd34042.webp'
    const rows = Array.from({ length: 61 }, (_, index) => ({
      id: `material-${index}`, slug: `material-${index}`, title: `Material ${index}`, category: 'cemento',
      description: 'Material de construcción', price: 12, currency: 'USD', province: 'La Habana', municipality: 'Playa',
      coordinates: { latitude: 23.11, longitude: -82.36 }, availability: 'available', photo_urls: index === 0 ? [coverPath] : [],
      updated_at: '2026-11-05T00:00:00Z',
    }))
    query.range.mockImplementation((start: number) => {
      Object.assign(query, { data: rows.slice(start, start + 60), count: 61 })
      return query
    })
    createSignedUrls.mockResolvedValue({ data: [{ path: coverPath, signedUrl: 'https://example.test/material-thumbnail' }], error: null })

    const items = await fetchMaterialListingsForMap({ province: 'La Habana', category: 'cemento' })

    expect(items).toHaveLength(61)
    expect(items[0]).toMatchObject({ municipality: 'Playa', coordinates: { latitude: 23.11, longitude: -82.36 }, photoUrls: ['https://example.test/material-thumbnail'] })
    expect(query.range.mock.calls).toEqual([[0, 59], [60, 119]])
    expect(query.eq).toHaveBeenCalledWith('province', 'La Habana')
    expect(createSignedUrl).not.toHaveBeenCalled()
    expect(createSignedUrls).toHaveBeenCalledWith([coverPath], 3600)
    expect(items[0]?.photoUrls).toEqual(['https://example.test/material-thumbnail'])
  })

  it('marks a referenced private photo unavailable when Storage cannot sign it', async () => {
    const photoPath = 'f7adba7c-367d-42a8-933a-af01f7f9155a/45c8e993-b64a-4d1c-9e58-20ad1a25eb6b/72b35ff4-8507-4950-ab14-ed1d9dd34042.webp'
    Object.assign(query, {
      data: [{ id: '1', slug: 'cemento', title: 'Cemento gris', category: 'cemento', description: 'Cemento para obra', price: 1, currency: 'USD', province: 'La Habana', availability: 'limited', photo_urls: [photoPath], updated_at: '2026-11-05T00:00:00Z' }],
    })
    createSignedUrls.mockResolvedValue({ data: [{ path: photoPath, signedUrl: null, error: { message: 'storage unavailable' } }], error: null })
    createSignedUrl.mockResolvedValue({ data: null, error: new Error('image transformation unavailable') })

    const result = await fetchMaterialListings()

    expect(createSignedUrls).toHaveBeenCalledWith([photoPath], 3600)
    expect(result.items[0]).toMatchObject({ photoUrls: [], photoUnavailable: true })
  })

  it('signs each material card carousel photo as a compact thumbnail', async () => {
    const photoPath = 'f7adba7c-367d-42a8-933a-af01f7f9155a/45c8e993-b64a-4d1c-9e58-20ad1a25eb6b/72b35ff4-8507-4950-ab14-ed1d9dd34042.webp'
    Object.assign(query, {
      data: [{ id: '1', slug: 'cemento', title: 'Cemento gris', category: 'cemento', description: 'Cemento para obra', price: 1, currency: 'USD', province: 'La Habana', availability: 'limited', photo_urls: [photoPath], updated_at: '2026-11-05T00:00:00Z' }],
    })
    createSignedUrl.mockResolvedValue({ data: { signedUrl: 'https://example.test/material-thumbnail' }, error: null })

    const result = await fetchMaterialListings()

    expect(createSignedUrl).toHaveBeenCalledWith(photoPath, 3600, {
      transform: { width: 420, height: 192, resize: 'cover', quality: 65 },
    })
    expect(createSignedUrls).not.toHaveBeenCalled()
    expect(result.items[0]).toMatchObject({ photoUrls: ['https://example.test/material-thumbnail'], photoUnavailable: false })
  })

  it('signs only photo paths belonging to the current owner and edited listing', async () => {
    const ownerId = '11111111-1111-4111-8111-111111111111'
    const listingId = '22222222-2222-4222-8222-222222222222'
    const photoPath = `${ownerId}/${listingId}/33333333-3333-4333-8333-333333333333.webp`
    const otherOwnerPath = `44444444-4444-4444-8444-444444444444/${listingId}/55555555-5555-4555-8555-555555555555.webp`
    const otherListingPath = `${ownerId}/66666666-6666-4666-8666-666666666666/77777777-7777-4777-8777-777777777777.webp`
    createSignedUrls.mockResolvedValue({ data: [{ path: photoPath, signedUrl: 'https://example.test/signed.webp?token=temporary' }], error: null })

    const result = await createOwnedMaterialPhotoPreviews(listingId, [photoPath, otherOwnerPath, otherListingPath])

    expect(createSignedUrls).toHaveBeenCalledWith([photoPath], 3600)
    expect(result).toEqual({ photos: [{ path: photoPath, url: 'https://example.test/signed.webp?token=temporary' }], unavailableCount: 2 })
  })

  it('signs the private cover for each owned material listing card', async () => {
    const ownerId = '11111111-1111-4111-8111-111111111111'
    const listingId = '22222222-2222-4222-8222-222222222222'
    const photoPath = `${ownerId}/${listingId}/33333333-3333-4333-8333-333333333333.webp`
    rpc.mockResolvedValue({ data: [{
      id: listingId, slug: 'cemento', title: 'Cemento gris', category: 'cemento', description: 'Sacos',
      price: 12.5, currency: 'USD', province: 'La Habana', municipality: 'Plaza', coordinates: null,
      availability: 'available', photo_urls: [photoPath], updated_at: '2026-12-01T00:00:00Z', status: 'pending_review',
    }], error: null })
    createSignedUrls.mockResolvedValue({ data: [{ path: photoPath, signedUrl: 'https://example.test/cover?token=temporary' }], error: null })

    const result = await fetchMyMaterialListings()

    expect(rpc).toHaveBeenCalledWith('get_my_material_listings')
    expect(createSignedUrls).toHaveBeenCalledWith([photoPath], 3600)
    expect(result[0]).toMatchObject({ photoPaths: [photoPath], photoUrls: ['https://example.test/cover?token=temporary'], photoUnavailable: false })
  })

  it('does not sign a material image path owned by another account or listing', async () => {
    const listingId = '22222222-2222-4222-8222-222222222222'
    const foreignPath = `44444444-4444-4444-8444-444444444444/${listingId}/33333333-3333-4333-8333-333333333333.webp`
    rpc.mockResolvedValue({ data: [{
      id: listingId, slug: 'cemento', title: 'Cemento gris', category: 'cemento', description: 'Sacos',
      price: 12.5, currency: 'USD', province: 'La Habana', municipality: null, coordinates: null,
      availability: 'available', photo_urls: [foreignPath], updated_at: '2026-12-01T00:00:00Z', status: 'pending_review',
    }], error: null })

    const result = await fetchMyMaterialListings()

    expect(createSignedUrls).not.toHaveBeenCalled()
    expect(result[0]).toMatchObject({ photoUrls: [], photoUnavailable: true })
  })
})
