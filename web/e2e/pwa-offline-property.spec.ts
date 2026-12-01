import { expect, test } from '@playwright/test'

const qaOwnerId = 'bb4455b8-0330-440d-ace3-33d0ba5fc28a'
const productionPwaBuild = process.env.CUBITAT_E2E_PWA_BUILD === 'true'

async function installPwaSession(page: import('@playwright/test').Page, ownerId: string) {
  await page.goto('/')
  await page.evaluate(owner => {
    const expiresAt = Math.floor(Date.now() / 1000) + 3600
    localStorage.setItem('cubitat-auth-token', JSON.stringify({
      access_token: 'qa-token', token_type: 'bearer', expires_in: 3600, expires_at: expiresAt,
      refresh_token: 'qa-refresh', user: { id: owner, email: 'qa@example.com', user_metadata: { full_name: 'QA Offline' } },
    }))
  }, ownerId)
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker?.controller))).toBe(true)
}

async function seedMarketplaceDraft(page: import('@playwright/test').Page, kind: 'service' | 'material', id: string, value: Record<string, unknown>) {
  await page.evaluate(({ draftKind, ownerId, draftId, draftValue }) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('cubitat-marketplace-drafts', 2)
    open.onupgradeneeded = () => {
      const db = open.result
      if (!db.objectStoreNames.contains('drafts')) db.createObjectStore('drafts')
      if (!db.objectStoreNames.contains('owned-listings')) db.createObjectStore('owned-listings')
    }
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('drafts', 'readwrite')
      tx.objectStore('drafts').put({ kind: draftKind, userId: ownerId, id: draftId, updatedAt: new Date().toISOString(), value: draftValue, photos: [], submitWhenOnline: false }, JSON.stringify([draftKind, ownerId, draftId]))
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error) }
    }
  }), { draftKind: kind, ownerId: qaOwnerId, draftId: id, draftValue: value })
}

async function mockMarketplaceApi(page: import('@playwright/test').Page, kind: 'service' | 'material', onCreate: () => void) {
  await page.route('**/api/supabase/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path.endsWith('/auth/v1/user')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
        id: qaOwnerId, email: 'qa@example.com', user_metadata: { full_name: 'QA Offline' }, role: 'authenticated', aud: 'authenticated',
      }) })
      return
    }
    if (path.endsWith(`/rest/v1/${kind === 'service' ? 'home_service_providers' : 'material_listings'}`) && request.method() === 'POST') {
      onCreate()
      await route.fulfill({ status: 201, contentType: 'application/json', body: kind === 'service' ? '[]' : JSON.stringify({ id: 'a66d2f4a-3d6a-4420-a349-a2bb6d6811a5' }) })
      return
    }
    if (path.endsWith('/rest/v1/rpc/update_material_listing')) {
      await route.fulfill({ status: 204, body: '' })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  })
}

test('la PWA reabre offline un envío de vivienda pendiente y lo sincroniza al reconectar', async ({ page, context }) => {
  test.skip(!productionPwaBuild, 'Requiere ejecutar contra una compilación de producción con service worker; el servidor Vite de desarrollo lo desactiva.')
  test.setTimeout(90_000)
  const ownerId = 'bb4455b8-0330-440d-ace3-33d0ba5fc28a'
  const propertyId = 'c9e26eb4-0407-4ff2-a93e-b680681bc882'
  const imageId = 'f739eeba-0c96-4545-a01b-793622d02b78'
  let propertyWrites = 0
  let imageUploads = 0

  await page.route('**/api/supabase/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path.endsWith('/auth/v1/user')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
        id: ownerId, email: 'qa@example.com', user_metadata: { full_name: 'QA Offline' }, role: 'authenticated', aud: 'authenticated',
      }) })
      return
    }
    if (path.endsWith('/rest/v1/properties') && request.method() === 'POST') {
      propertyWrites += 1
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: propertyId }) })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  })
  await page.route('**/api/property-images/upload', async route => {
    imageUploads += 1
    await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ path: `${ownerId}/${imageId}.webp` }) })
  })

  await page.goto('/')
  await page.evaluate(({ owner, image }) => {
    const expiresAt = Math.floor(Date.now() / 1000) + 3600
    localStorage.setItem('cubitat-auth-token', JSON.stringify({
      access_token: 'qa-token', token_type: 'bearer', expires_in: 3600, expires_at: expiresAt,
      refresh_token: 'qa-refresh', user: { id: owner, email: 'qa@example.com', user_metadata: { full_name: 'QA Offline' } },
    }))
    return new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('cubitat-publication-drafts', 2)
      open.onupgradeneeded = () => {
        const db = open.result
        if (!db.objectStoreNames.contains('drafts')) db.createObjectStore('drafts')
        if (!db.objectStoreNames.contains('owned-properties')) db.createObjectStore('owned-properties')
      }
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const db = open.result
        const key = JSON.stringify([owner, null])
        const tx = db.transaction('drafts', 'readwrite')
        tx.objectStore('drafts').put({
          formData: {
            operation: 'venta', propertyType: 'casa', description: 'Vivienda QA para probar el envío PWA sin conexión.',
            priceUsd: '68000', priceCurrency: 'USD', streetAddress: 'Calle de prueba s/n', noStreetNumber: true,
            province: 'La Habana', municipality: 'Playa', neighborhood: 'Miramar', location: 'Playa, La Habana',
            latitude: 23.12, longitude: -82.4, bedrooms: 2, bathrooms: 1, halfBathrooms: 0, parking: 0,
            levels: 1, floorLevel: 0, landSize: '', unknownLand: false, constructionSize: '90', unknownConstruction: false,
            gardenSize: '', noGarden: false, ageYears: 5, isNewBuild: false, unknownAge: false,
            hasCistern: false, hasStreetGas: false, has220v: false, hasAc: false, isFurnished: false,
            hasLandline: false, hasTerrace: false, hasPatio: false, hasPool: false, hasPortal: false,
            contactName: 'QA Offline', contactPhone: '+5350000000',
          },
          images: [{ dataUrl: image, name: 'offline.webp', size: 1 }],
          step: 8, existingAmenities: [], submissionId: 'e24bf349-1057-4fb5-8966-164d4ed6069b',
          edited: false, submitWhenOnline: false,
        }, key)
        tx.oncomplete = () => { db.close(); resolve() }
        tx.onerror = tx.onabort = () => { db.close(); reject(tx.error) }
      }
    })
  }, { owner: ownerId, image: 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA==' })

  await page.goto('/publicar?tipo=propiedad&load_draft=true')
  await expect(page.getByRole('heading', { name: 'Publicar propiedad' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker?.controller))).toBe(true)
  await expect(page.getByPlaceholder('Ej: Alejandro Gómez')).toHaveValue('QA Offline')

  await context.setOffline(true)
  await page.getByRole('button', { name: 'Publicar Propiedad' }).click()
  await expect(page.getByRole('status').filter({ hasText: /envío pendiente/i })).toContainText(/envío pendiente/i)
  expect(propertyWrites).toBe(0)
  expect(imageUploads).toBe(0)
  await expect.poll(() => page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('cubitat-publication-drafts', 2)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const result = await new Promise<{ submitWhenOnline?: boolean } | undefined>((resolve, reject) => {
      const tx = db.transaction('drafts', 'readonly')
      const request = tx.objectStore('drafts').get(JSON.stringify(['bb4455b8-0330-440d-ace3-33d0ba5fc28a', null]))
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    db.close()
    return result?.submitWhenOnline
  })).toBe(true)

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Publicar propiedad' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: /se (enviará|mandará) cuando vuelva la conexión/i }).first()).toBeVisible()

  await context.setOffline(false)
  await expect(page.getByRole('heading', { name: '¡Publicación recibida!' })).toBeVisible({ timeout: 30_000 })
  expect(propertyWrites).toBe(1)
  expect(imageUploads).toBe(1)
})

test('la PWA reanuda y sincroniza un perfil de servicio guardado offline', async ({ page, context }) => {
  test.skip(!productionPwaBuild, 'Requiere ejecutar contra una compilación de producción con service worker; el servidor Vite de desarrollo lo desactiva.')
  let creates = 0
  const draftId = 'pwa-service-offline'
  await mockMarketplaceApi(page, 'service', () => { creates += 1 })
  await installPwaSession(page, qaOwnerId)
  await seedMarketplaceDraft(page, 'service', draftId, {
    displayName: 'Servicio PWA QA', category: 'plomeria', description: 'Perfil de prueba offline para verificar la sincronización PWA al reconectar.',
    province: 'La Habana', municipality: 'Playa', municipalities: '', coordinates: null,
    phone: '', whatsapp: '', galleryReferences: [], galleryUrls: [], step: 4,
    newProviderId: '05551c6e-9b20-4ca3-88a4-6ddde3a65041',
  })

  await page.goto(`/publicar-servicio?draft_id=${draftId}`)
  await expect(page.getByLabel('Nombre del profesional o negocio')).toHaveValue('Servicio PWA QA')
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Enviar a revisión' }).click()
  await expect(page.getByRole('status').filter({ hasText: /se (enviará|mandará) cuando vuelva la conexión/i }).first()).toBeVisible()
  expect(creates).toBe(0)

  await page.reload()
  await expect(page.getByRole('status').filter({ hasText: /se (enviará|mandará) cuando vuelva la conexión/i }).first()).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByRole('heading', { name: 'Perfil enviado a revisión' })).toBeVisible({ timeout: 30_000 })
  expect(creates).toBe(1)
})

test('la PWA reanuda y sincroniza un anuncio de material guardado offline', async ({ page, context }) => {
  test.skip(!productionPwaBuild, 'Requiere ejecutar contra una compilación de producción con service worker; el servidor Vite de desarrollo lo desactiva.')
  let creates = 0
  const draftId = 'pwa-material-offline'
  await mockMarketplaceApi(page, 'material', () => { creates += 1 })
  await installPwaSession(page, qaOwnerId)
  await seedMarketplaceDraft(page, 'material', draftId, {
    title: 'Material PWA QA', category: 'cemento', description: 'Anuncio de prueba offline para verificar sincronización PWA al reconectar.',
    province: 'La Habana', municipality: 'Playa', coordinates: { latitude: 23.12, longitude: -82.4 },
    price: '125', currency: 'USD', availability: 'available', phone: '', whatsapp: '',
    photoPaths: [], photoPreviews: [], removedPhotoPaths: [], step: 5,
    newListingToken: '0662c30e-cee7-4140-8f98-dd26cad65421',
  })

  await page.goto(`/publicar-material?draft_id=${draftId}`)
  await expect(page.getByLabel('Nombre del producto')).toHaveValue('Material PWA QA')
  await context.setOffline(true)
  await page.getByRole('button', { name: /Enviar a revisión/ }).click()
  await expect(page.getByRole('status').filter({ hasText: /se (enviará|mandará) cuando vuelva la conexión/i }).first()).toBeVisible()
  expect(creates).toBe(0)

  await page.reload()
  await expect(page.getByRole('status').filter({ hasText: /se (enviará|mandará) cuando vuelva la conexión/i }).first()).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByRole('heading', { name: 'Anuncio enviado a revisión' })).toBeVisible({ timeout: 30_000 })
  expect(creates).toBe(1)
})
