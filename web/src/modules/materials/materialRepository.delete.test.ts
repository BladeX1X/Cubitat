import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getUser, from, deleteRow, eq, select, storageFrom, remove, logSafeEvent } = vi.hoisted(() => ({
  getUser: vi.fn(), from: vi.fn(), deleteRow: vi.fn(), eq: vi.fn(), select: vi.fn(),
  storageFrom: vi.fn(), remove: vi.fn(), logSafeEvent: vi.fn(),
}))

vi.mock('../../shared/lib/supabaseClient', () => ({
  supabase: { auth: { getUser }, from, storage: { from: storageFrom } },
}))
vi.mock('../../shared/lib/logger', () => ({ logSafeEvent, sanitizeErrorReason: vi.fn(() => 'STORAGE_CLEANUP_FAILED') }))

import { deleteMyMaterialListing } from './materialRepository'

const ownerId = '11111111-1111-4111-8111-111111111111'
const listingId = '22222222-2222-4222-8222-222222222222'
const ownedPhoto = `${ownerId}/${listingId}/33333333-3333-4333-8333-333333333333.webp`

describe('delete owned material listing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getUser.mockResolvedValue({ data: { user: { id: ownerId } }, error: null })
    from.mockReturnValue({ delete: deleteRow })
    deleteRow.mockReturnValue({ eq })
    eq.mockReturnValue({ select })
    select.mockResolvedValue({ data: [{ id: listingId }], error: null })
    storageFrom.mockReturnValue({ remove })
    remove.mockResolvedValue({ error: null })
  })

  it('deletes the owned row and only removes photo paths for this owner and listing', async () => {
    const otherOwnersPhoto = `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/${listingId}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.webp`
    const otherListingPhoto = `${ownerId}/cccccccc-cccc-4ccc-8ccc-cccccccccccc/dddddddd-dddd-4ddd-8ddd-dddddddddddd.webp`

    await expect(deleteMyMaterialListing(listingId, [ownedPhoto, ownedPhoto, otherOwnersPhoto, otherListingPhoto, 'https://external.test/photo.webp']))
      .resolves.toBeUndefined()

    expect(from).toHaveBeenCalledWith('material_listings')
    expect(eq).toHaveBeenCalledWith('id', listingId)
    expect(storageFrom).toHaveBeenCalledWith('material-listings')
    expect(remove).toHaveBeenCalledWith([ownedPhoto])
  })

  it('does not treat storage cleanup failure as a failed row deletion', async () => {
    remove.mockRejectedValueOnce(new Error('network'))

    await expect(deleteMyMaterialListing(listingId, [ownedPhoto])).resolves.toBeUndefined()
    expect(logSafeEvent).toHaveBeenCalledWith(expect.objectContaining({ action: 'cleanup_deleted_material_photos', level: 'warn' }))
  })

  it('does not attempt storage cleanup if the row deletion was rejected', async () => {
    select.mockResolvedValueOnce({ data: null, error: { code: '42501' } })

    await expect(deleteMyMaterialListing(listingId, [ownedPhoto])).rejects.toThrow('MATERIAL_LISTING_DELETE_FAILED')
    expect(remove).not.toHaveBeenCalled()
  })
})
