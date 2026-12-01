import type { OwnedHomeServiceProvider } from './types'

type ServiceEditDraft = {
  photos: File[]
  submitWhenOnline?: boolean
  value: Record<string, unknown>
}

/** True when an edit differs from the server profile or is explicitly queued offline. */
export function hasPendingServiceEdit(profile: OwnedHomeServiceProvider, draft: ServiceEditDraft): boolean {
  if (draft.submitWhenOnline || draft.photos.length > 0) return true

  const value = draft.value
  const stringValue = (key: string, fallback: string) => typeof value[key] === 'string' ? value[key] as string : fallback
  const coordinates = Object.hasOwn(value, 'coordinates')
    ? value.coordinates && typeof value.coordinates === 'object'
      ? value.coordinates as { latitude?: unknown; longitude?: unknown }
      : null
    : profile.coordinates ?? null
  const municipalities = [
    stringValue('municipality', ''),
    ...(typeof value.municipalities === 'string' ? value.municipalities.split(',') : []),
  ].map((municipality) => municipality.trim()).filter(Boolean)
  const uniqueMunicipalities = [...new Set(municipalities)].sort()
  const profileMunicipalities = [...new Set(profile.municipalities.map((municipality) => municipality.trim()).filter(Boolean))].sort()
  const galleryReferences = Array.isArray(value.galleryReferences)
    ? value.galleryReferences.filter((reference): reference is string => typeof reference === 'string')
    : profile.galleryReferences

  return stringValue('displayName', profile.displayName) !== profile.displayName
    || stringValue('category', profile.category) !== profile.category
    || stringValue('description', profile.description) !== profile.description
    || stringValue('province', profile.province) !== profile.province
    || JSON.stringify(uniqueMunicipalities) !== JSON.stringify(profileMunicipalities)
    || stringValue('phone', profile.phone ?? '') !== (profile.phone ?? '')
    || stringValue('whatsapp', profile.whatsapp ?? '') !== (profile.whatsapp ?? '')
    || JSON.stringify(galleryReferences) !== JSON.stringify(profile.galleryReferences)
    || (coordinates === null) !== (profile.coordinates == null)
    || (coordinates !== null && profile.coordinates != null && (
      Number(coordinates.latitude) !== Number(profile.coordinates.latitude)
      || Number(coordinates.longitude) !== Number(profile.coordinates.longitude)
    ))
}
