import type { OwnedMaterialListing } from './types'

type MaterialEditDraft = {
  photos: File[]
  submitWhenOnline?: boolean
  value: Record<string, unknown>
}

/** True only when a local edit differs from the server version or is explicitly queued offline. */
export function hasPendingMaterialEdit(listing: OwnedMaterialListing, draft: MaterialEditDraft): boolean {
  if (draft.submitWhenOnline || draft.photos.length > 0) return true

  const value = draft.value as Record<string, unknown>
  const stringValue = (key: string, fallback: string) => typeof value[key] === 'string' ? value[key] as string : fallback
  const priceValue = value.price
  const price = typeof priceValue === 'number'
    ? priceValue
    : typeof priceValue === 'string'
      ? priceValue.trim() ? Number(priceValue) : null
      : listing.price
  const coordinates = Object.hasOwn(value, 'coordinates')
    ? value.coordinates && typeof value.coordinates === 'object'
      ? value.coordinates as { latitude?: unknown; longitude?: unknown }
      : null
    : listing.coordinates ?? null
  const photoPaths = Array.isArray(value.photoPaths) ? value.photoPaths : listing.photoPaths
  const removedPhotoPaths = Array.isArray(value.removedPhotoPaths) ? value.removedPhotoPaths : []

  return Boolean(removedPhotoPaths.length)
    || stringValue('title', listing.title) !== listing.title
    || stringValue('category', listing.category) !== listing.category
    || stringValue('description', listing.description) !== listing.description
    || stringValue('province', listing.province) !== listing.province
    || stringValue('municipality', listing.municipality ?? '') !== (listing.municipality ?? '')
    || (Number.isFinite(price) ? price : null) !== listing.price
    || stringValue('currency', listing.currency) !== listing.currency
    || stringValue('availability', listing.availability) !== listing.availability
    || stringValue('phone', listing.phone ?? '') !== (listing.phone ?? '')
    || stringValue('whatsapp', listing.whatsapp ?? '') !== (listing.whatsapp ?? '')
    || JSON.stringify(photoPaths) !== JSON.stringify(listing.photoPaths)
    || (coordinates === null) !== (listing.coordinates == null)
    || (coordinates !== null && listing.coordinates != null && (
      Number(coordinates.latitude) !== Number(listing.coordinates.latitude)
      || Number(coordinates.longitude) !== Number(listing.coordinates.longitude)
    ))
}

export type MaterialEditFormSnapshot = {
  title: string
  category: string
  description: string
  province: string
  municipality: string
  coordinates: { latitude: number; longitude: number } | null
  price: string
  currency: string
  availability: string
  phone: string
  whatsapp: string
  photoPaths: string[]
  photoFiles: File[]
  removedPhotoPaths: string[]
  submitWhenOnline: boolean
}

/** Omits transient preview URLs and navigation step so opening an editor isn't itself a change. */
export function materialEditFormSignature(snapshot: MaterialEditFormSnapshot): string {
  return JSON.stringify({
    title: snapshot.title,
    category: snapshot.category,
    description: snapshot.description,
    province: snapshot.province,
    municipality: snapshot.municipality,
    coordinates: snapshot.coordinates,
    price: snapshot.price,
    currency: snapshot.currency,
    availability: snapshot.availability,
    phone: snapshot.phone,
    whatsapp: snapshot.whatsapp,
    photoPaths: snapshot.photoPaths,
    photoFiles: snapshot.photoFiles.map((file) => [file.name, file.size, file.type, file.lastModified]),
    removedPhotoPaths: snapshot.removedPhotoPaths,
    submitWhenOnline: snapshot.submitWhenOnline,
  })
}
