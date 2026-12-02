import { expect, test } from '@playwright/test'

const service = {
  id: 'b46e8c38-9a0d-4d62-98f8-9ea140100001',
  slug: 'qa-perfil-plomeria',
  display_name: 'Perfil QA de plomería',
  category: 'plomeria',
  description: 'Servicio sintético para revisar el cambio entre catálogos.',
  province: 'La Habana',
  municipalities: ['Playa'],
  gallery_urls: [],
  updated_at: '2026-12-02T12:00:00.000Z',
}

const material = {
  id: 'b46e8c38-9a0d-4d62-98f8-9ea140100002',
  slug: 'qa-cemento-gris',
  title: 'Material QA de cemento',
  category: 'cemento',
  description: 'Material sintético para revisar el cambio entre catálogos.',
  price: 10,
  currency: 'USD',
  province: 'La Habana',
  availability: 'available',
  photo_urls: [],
  updated_at: '2026-12-02T12:00:00.000Z',
}

test('Servicios y Materiales conservan sus tarjetas mientras se cambia de catálogo', async ({ page }) => {
  const requestCounts = new Map<string, number>()
  await page.route('**/*home_service_providers*', async (route) => {
    const count = (requestCounts.get('services') ?? 0) + 1
    requestCounts.set('services', count)
    if (count > 1) await new Promise((resolve) => setTimeout(resolve, 900))
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'content-range': '0-0/1' },
      body: JSON.stringify([service]),
    })
  })
  await page.route('**/*material_listings*', async (route) => {
    const count = (requestCounts.get('materials') ?? 0) + 1
    requestCounts.set('materials', count)
    if (count > 1) await new Promise((resolve) => setTimeout(resolve, 900))
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'content-range': '0-0/1' },
      body: JSON.stringify([material]),
    })
  })

  await page.goto('/materiales')
  await expect(page.getByText(material.title)).toBeVisible({ timeout: 15_000 })
  await page.getByRole('link', { name: 'Servicios' }).click()
  await expect(page.getByText(service.display_name)).toBeVisible({ timeout: 15_000 })
  await page.getByRole('link', { name: 'Materiales' }).click()

  await expect(page.getByText(material.title)).toBeVisible()
  await expect(page.getByRole('main', { name: 'Cargando materiales' })).toHaveCount(0)
  await expect(page.getByRole('status', { name: 'Actualizando materiales' })).toBeVisible()
  expect(requestCounts.get('materials')).toBeGreaterThanOrEqual(2)

  await page.getByRole('link', { name: 'Servicios' }).click()
  await expect(page.getByText(service.display_name)).toBeVisible()
  await expect(page.getByRole('main', { name: 'Cargando servicios' })).toHaveCount(0)
  await expect(page.getByRole('status', { name: 'Actualizando profesionales' })).toBeVisible()
  expect(requestCounts.get('services')).toBeGreaterThanOrEqual(2)
})
