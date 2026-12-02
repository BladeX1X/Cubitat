/** Short-lived, in-memory snapshots for public catalogs. Never persists data or signed URLs offline. */
export function createCatalogSnapshotCache<T>(ttlMs: number) {
  const entries = new Map<string, { value: T; savedAt: number }>()

  return {
    get(key: string, now = Date.now()): T | null {
      const entry = entries.get(key)
      if (!entry) return null
      if (now - entry.savedAt >= ttlMs) {
        entries.delete(key)
        return null
      }
      return entry.value
    },
    set(key: string, value: T, now = Date.now()) {
      entries.set(key, { value, savedAt: now })
    },
    clear() {
      entries.clear()
    },
  }
}
