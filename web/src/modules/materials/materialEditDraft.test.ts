import { describe, expect, it } from 'vitest'
import { hasPendingMaterialEdit, materialEditFormSignature } from './materialEditDraft'
import type { OwnedMaterialListing } from './types'
import type { MarketplaceDraft } from '../../pages/publish/marketplaceDraftStorage'

const listing: OwnedMaterialListing = {
  id: 'material-1', slug: 'cemento', title: 'Cemento gris', category: 'cemento',
  description: 'Sacos disponibles', price: 12.5, currency: 'USD', province: 'La Habana',
  municipality: 'Plaza', coordinates: { latitude: 23.1, longitude: -82.3 }, availability: 'available',
  phone: '+5350000000', whatsapp: null, photoUrls: [], photoPaths: ['owner/material/cover.webp'],
  updatedAt: '2026-12-01T10:00:00.000Z', status: 'pending_review',
}

function draft(value: Record<string, unknown>, submitWhenOnline = false): MarketplaceDraft {
  return { id: 'edit:material-1', kind: 'material', userId: 'owner', targetId: listing.id, updatedAt: '2026-12-01T10:01:00.000Z', value, photos: [], submitWhenOnline }
}

describe('material edit draft detection', () => {
  it('does not treat a hydration-only edit snapshot as pending changes', () => {
    expect(hasPendingMaterialEdit(listing, draft({
      title: listing.title, category: listing.category, description: listing.description,
      province: listing.province, municipality: listing.municipality, coordinates: listing.coordinates,
      price: String(listing.price), currency: listing.currency, availability: listing.availability,
      phone: listing.phone, whatsapp: '', photoPaths: listing.photoPaths,
      photoPreviews: [{ path: listing.photoPaths[0], url: 'https://temporary.test/signed-url' }], step: 4,
    }))).toBe(false)
  })

  it('detects edited fields, photo changes and explicit offline submissions', () => {
    const unchanged = {
      title: listing.title, category: listing.category, description: listing.description,
      province: listing.province, municipality: listing.municipality, coordinates: listing.coordinates,
      price: String(listing.price), currency: listing.currency, availability: listing.availability,
      phone: listing.phone, whatsapp: '', photoPaths: listing.photoPaths,
    }
    expect(hasPendingMaterialEdit(listing, draft({ ...unchanged, title: 'Cemento nuevo' }))).toBe(true)
    expect(hasPendingMaterialEdit(listing, draft({ ...unchanged, photoPaths: [...listing.photoPaths, 'owner/material/extra.webp'] }))).toBe(true)
    expect(hasPendingMaterialEdit(listing, draft(unchanged, true))).toBe(true)
  })
})

it('produces a different edit-form signature when form content changes', () => {
  const snapshot = {
    title: 'Cemento gris', category: 'cemento', description: 'Sacos disponibles', province: 'La Habana',
    municipality: 'Plaza', coordinates: listing.coordinates!, price: '12.5', currency: 'USD',
    availability: 'available', phone: '+5350000000', whatsapp: '', photoPaths: listing.photoPaths,
    photoFiles: [], removedPhotoPaths: [], submitWhenOnline: false,
  }
  const baseline = materialEditFormSignature(snapshot)
  expect(materialEditFormSignature({ ...snapshot })).toBe(baseline)
  expect(materialEditFormSignature({ ...snapshot, title: 'Cemento nuevo' })).not.toBe(baseline)
})
