type CatalogItemWithUpdateTime = { id: string; updatedAt: string }

const PHOTO_URL_REFRESH_MARGIN_MS = 2 * 60_000

function isPhotoUrlFresh(url: string, now: number) {
  try {
    const token = new URL(url).searchParams.get('token')
    if (!token) return true
    const payload = token.split('.')[1]
    if (!payload) return false
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const decoded = JSON.parse(atob(normalized)) as { exp?: unknown }
    return typeof decoded.exp === 'number' && decoded.exp * 1000 > now + PHOTO_URL_REFRESH_MARGIN_MS
  } catch {
    return false
  }
}

/** Keep unchanged image URLs stable across background catalog refreshes while their signatures remain valid. */
export function preserveFreshCatalogPhotos<T extends CatalogItemWithUpdateTime>(
  currentItems: readonly T[],
  incomingItems: readonly T[],
  getPhotoUrls: (item: T) => readonly string[],
  withPhotoUrls: (item: T, urls: string[]) => T,
  now = Date.now(),
) {
  const currentById = new Map(currentItems.map((item) => [item.id, item]))
  return incomingItems.map((incoming) => {
    const current = currentById.get(incoming.id)
    if (!current || current.updatedAt !== incoming.updatedAt) return incoming

    const currentUrls = [...getPhotoUrls(current)]
    const incomingUrls = getPhotoUrls(incoming)
    if (currentUrls.length === 0 || currentUrls.length !== incomingUrls.length) return incoming
    if (!currentUrls.every((url) => isPhotoUrlFresh(url, now))) return incoming
    return withPhotoUrls(incoming, currentUrls)
  })
}
