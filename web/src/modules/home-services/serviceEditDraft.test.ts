import { describe, expect, it } from 'vitest'
import { hasPendingServiceEdit } from './serviceEditDraft'
import type { OwnedHomeServiceProvider } from './types'

const profile: OwnedHomeServiceProvider = {
  id: 'service-1', slug: 'service-1', displayName: 'Plomería en Plaza',
  category: 'plomeria', description: 'Reparación de tuberías', province: 'La Habana',
  municipalities: ['Plaza de la Revolución', 'Centro Habana'], coordinates: { latitude: 23.12, longitude: -82.38 },
  phone: null, whatsapp: '+5355550000', galleryUrls: ['https://example.test/signed-photo'],
  galleryReferences: ['owner/service/photo.webp'], updatedAt: '2026-12-01T10:00:00Z', status: 'pending_review',
}

const matchingDraft = {
  photos: [], submitWhenOnline: false,
  value: {
    displayName: profile.displayName, category: profile.category, description: profile.description,
    province: profile.province, municipality: 'Plaza de la Revolución', municipalities: 'Centro Habana',
    coordinates: profile.coordinates, phone: '', whatsapp: profile.whatsapp,
    galleryReferences: profile.galleryReferences, galleryUrls: ['https://example.test/new-signed-url'], step: 4,
  },
}

describe('hasPendingServiceEdit', () => {
  it('ignores an autosaved draft that matches the server profile', () => {
    expect(hasPendingServiceEdit(profile, matchingDraft)).toBe(false)
  })

  it('detects changed fields, new photos, and an explicitly queued offline submit', () => {
    expect(hasPendingServiceEdit(profile, { ...matchingDraft, value: { ...matchingDraft.value, description: 'Otra descripción' } })).toBe(true)
    expect(hasPendingServiceEdit(profile, { ...matchingDraft, photos: [new File(['photo'], 'work.webp', { type: 'image/webp' })] })).toBe(true)
    expect(hasPendingServiceEdit(profile, { ...matchingDraft, submitWhenOnline: true })).toBe(true)
  })
})
