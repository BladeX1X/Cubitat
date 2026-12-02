export type CatalogMapScope = { listingIds: string[] | null; source: 'viewport' | 'selection' }

export const EMPTY_CATALOG_MAP_SCOPE: CatalogMapScope = { listingIds: null, source: 'viewport' }

export function selectCatalogMapGroup(listingIds: string[]): CatalogMapScope {
  return { listingIds, source: 'selection' }
}

export function getSelectedCatalogMapListingIds(scope: CatalogMapScope): string[] | undefined {
  return scope.source === 'selection' ? scope.listingIds ?? undefined : undefined
}

export function updateCatalogMapViewport(scope: CatalogMapScope, listingIds: string[]): CatalogMapScope {
  return scope.source === 'selection' ? scope : { listingIds, source: 'viewport' }
}

/** Keeps already-rendered private photo URLs stable when map data replaces cards. */
export function preserveLoadedCatalogMapPhotos<T extends { id: string }>(
  mapItems: readonly T[],
  loadedItems: readonly T[],
  getPhotos: (item: T) => readonly string[],
  withPhotos: (item: T, photos: string[]) => T,
): T[] {
  const loadedById = new Map(loadedItems.map((item) => [item.id, item]))
  return mapItems.map((item) => {
    const loadedItem = loadedById.get(item.id)
    const photos = loadedItem ? getPhotos(loadedItem) : []
    return photos.length > 0 ? withPhotos(item, [...photos]) : item
  })
}
