import { describe, expect, it } from 'vitest'
import { createCatalogSnapshotCache } from './catalogSnapshotCache'

describe('public catalog snapshot cache', () => {
  it('returns a snapshot during its short memory lifetime', () => {
    const cache = createCatalogSnapshotCache<string>(60_000)
    cache.set('all', 'latest public page', 100)

    expect(cache.get('all', 60_099)).toBe('latest public page')
  })

  it('expires signed catalog snapshots before their photo links expire', () => {
    const cache = createCatalogSnapshotCache<string>(45 * 60_000)
    cache.set('all', 'page', 100)

    expect(cache.get('all', 45 * 60_000 + 100)).toBeNull()
  })

  it('keeps filter keys isolated and supports clearing on account or app changes', () => {
    const cache = createCatalogSnapshotCache<string>(60_000)
    cache.set('all', 'all results', 100)
    cache.set('province=Holguin', 'filtered results', 100)

    expect(cache.get('province=Holguin', 101)).toBe('filtered results')
    expect(cache.get('all', 101)).toBe('all results')
    cache.clear()
    expect(cache.get('all', 102)).toBeNull()
  })
})
