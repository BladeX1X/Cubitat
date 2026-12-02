import { describe, expect, it } from 'vitest'
import { preserveFreshCatalogPhotos } from './preserveCatalogPhotos'

type Item = { id: string; updatedAt: string; photoUrls: string[] }

function signedUrl(exp: number) {
  const payload = btoa(JSON.stringify({ exp })).replace(/=/g, '')
  return `https://storage.example/photo.webp?token=header.${payload}.signature`
}

describe('preserveFreshCatalogPhotos', () => {
  it('keeps the existing photo URL when the listing is unchanged and its signature is fresh', () => {
    const oldUrl = signedUrl(10_000)
    const current: Item = { id: 'one', updatedAt: 'same', photoUrls: [oldUrl] }
    const incoming: Item = { ...current, photoUrls: [signedUrl(11_000)] }

    expect(preserveFreshCatalogPhotos([current], [incoming], (item) => item.photoUrls, (item, photoUrls) => ({ ...item, photoUrls }), 1_000)[0]?.photoUrls).toEqual([oldUrl])
  })

  it('uses new photos when listing data changed or the old signature is expiring', () => {
    const oldUrl = signedUrl(100)
    const current: Item = { id: 'one', updatedAt: 'old', photoUrls: [oldUrl] }
    const changed: Item = { ...current, updatedAt: 'new', photoUrls: ['/new.webp'] }
    const refreshed: Item = { ...current, photoUrls: ['/fresh.webp'] }

    expect(preserveFreshCatalogPhotos([current], [changed], (item) => item.photoUrls, (item, photoUrls) => ({ ...item, photoUrls }), 1_000)[0]?.photoUrls).toEqual(['/new.webp'])
    expect(preserveFreshCatalogPhotos([current], [refreshed], (item) => item.photoUrls, (item, photoUrls) => ({ ...item, photoUrls }), 1_000)[0]?.photoUrls).toEqual(['/fresh.webp'])
  })
})
