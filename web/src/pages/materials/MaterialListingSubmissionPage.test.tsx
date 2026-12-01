import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MaterialListingSubmissionPage } from './MaterialListingSubmissionPage'

const materialMocks = vi.hoisted(() => ({
  compressPhoto: vi.fn(),
  create: vi.fn(),
  createPreviews: vi.fn(),
  fetchMine: vi.fn(),
  removePhotos: vi.fn(),
  update: vi.fn(),
  uploadPhotos: vi.fn(),
  saveDraft: vi.fn(),
  readDraft: vi.fn(),
  removeDraft: vi.fn(),
  readOwned: vi.fn(),
  saveOwned: vi.fn(),
  removeOwned: vi.fn(),
}))

vi.mock('../../modules/materials/materialRepository', () => ({
  createMaterialListing: materialMocks.create,
  createOwnedMaterialPhotoPreviews: materialMocks.createPreviews,
  fetchMyMaterialListings: materialMocks.fetchMine,
  removeUnattachedMaterialPhotos: materialMocks.removePhotos,
  updateMaterialListing: materialMocks.update,
  uploadMaterialPhotos: materialMocks.uploadPhotos,
}))

vi.mock('../../shared/lib/catalogPhotos', () => ({
  compressCatalogPhoto: materialMocks.compressPhoto,
}))
vi.mock('../publish/marketplaceDraftStorage', () => ({
  saveMarketplaceDraft: materialMocks.saveDraft,
  readMarketplaceDraft: materialMocks.readDraft,
  removeMarketplaceDraft: materialMocks.removeDraft,
  readOwnedMarketplaceSnapshot: materialMocks.readOwned,
  saveOwnedMarketplaceSnapshot: materialMocks.saveOwned,
  removeOwnedMarketplaceSnapshot: materialMocks.removeOwned,
}))
vi.mock('../publish/PublicationLocationField', () => ({
  PublicationLocationField: ({ province, municipality, onProvinceChange, onMunicipalityChange, onCoordinatesChange }: { province: string; municipality: string; onProvinceChange: (value: string) => void; onMunicipalityChange: (value: string) => void; onCoordinatesChange: (latitude: number, longitude: number) => void }) => <div><label>Provincia<select required value={province} onChange={(event) => onProvinceChange(event.target.value)}><option value="">Selecciona</option><option value="La Habana">La Habana</option><option value="Santiago de Cuba">Santiago de Cuba</option></select></label><label>Municipio<select required value={municipality} onChange={(event) => onMunicipalityChange(event.target.value)}><option value="">Selecciona</option><option value="Playa">Playa</option><option value="Santiago de Cuba">Santiago de Cuba</option></select></label><button type="button" onClick={() => onCoordinatesChange(20.01234, -75.81234)}>Marcar punto</button></div>,
}))

async function advanceMaterialTo(targetStep: number) {
  const labels = ['Producto', 'Ubicación', 'Precio y detalles', 'Fotos', 'Contacto']
  const currentHeading = screen.getByRole('heading', { level: 2 }).textContent ?? ''
  let current = labels.indexOf(currentHeading) + 1
  if (current < 1) current = 1
  while (current < targetStep) {
    if (current === 2 && !(screen.getByLabelText('Municipio') as HTMLSelectElement).value) fireEvent.change(screen.getByLabelText('Municipio'), { target: { value: (screen.getByLabelText('Provincia') as HTMLSelectElement).value === 'Santiago de Cuba' ? 'Santiago de Cuba' : 'Playa' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: labels[current] })).toBeVisible())
    current += 1
  }
  while (current > targetStep) {
    fireEvent.click(screen.getByRole('button', { name: 'Paso anterior' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: labels[current - 2] })).toBeVisible())
    current -= 1
  }
}

async function submitMaterial() {
  await advanceMaterialTo(5)
  fireEvent.submit(document.querySelector('form')!)
}

describe('MaterialListingSubmissionPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
  })

  beforeEach(() => {
    vi.clearAllMocks()
    materialMocks.fetchMine.mockResolvedValue([])
    materialMocks.readDraft.mockResolvedValue(null)
    materialMocks.readOwned.mockResolvedValue(null)
    materialMocks.saveDraft.mockResolvedValue(undefined)
    materialMocks.removeDraft.mockResolvedValue(undefined)
    materialMocks.saveOwned.mockResolvedValue(undefined)
    materialMocks.removeOwned.mockResolvedValue(undefined)
    materialMocks.createPreviews.mockResolvedValue({ photos: [], unavailableCount: 0 })
    materialMocks.compressPhoto.mockImplementation(async (file: File) => new File([file], file.name.replace(/\.[^.]+$/, '.webp'), { type: 'image/webp' }))
    materialMocks.create.mockResolvedValue('listing-qa')
    materialMocks.uploadPhotos.mockResolvedValue(['owner/listing/photo-1.webp', 'owner/listing/photo-2.webp'])
    materialMocks.update.mockResolvedValue(undefined)
    materialMocks.removePhotos.mockResolvedValue(undefined)
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:material-preview'), revokeObjectURL: vi.fn() })
  })

  it('requires a product name before advancing from the first step', () => {
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(screen.getByRole('heading', { level: 2, name: /^Producto$/ })).toBeVisible()
    expect(screen.getByLabelText('Nombre del producto')).toBeInvalid()
  })

  it('returns to my material listings after sending a new ad, even when the form back action points to the publish selector', async () => {
    const onBack = vi.fn()
    const onSubmitted = vi.fn()
    render(<MaterialListingSubmissionPage onBack={onBack} onSubmitted={onSubmitted} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Material QA para retorno' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción de prueba suficientemente larga para enviar el anuncio.' } })

    await submitMaterial()
    expect(await screen.findByRole('heading', { name: 'Anuncio enviado a revisión' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Volver a mis anuncios' }))

    expect(onSubmitted).toHaveBeenCalledOnce()
    expect(onBack).not.toHaveBeenCalled()
  })

  it('keeps a requested material submission locally while offline', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="owner-offline" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Material pendiente offline' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Material guardado sin conexión para validar la cola local.' } })
    await submitMaterial()

    await waitFor(() => expect(materialMocks.saveDraft).toHaveBeenCalledOnce())
    expect(materialMocks.saveDraft.mock.calls[0][0]).toMatchObject({ submitWhenOnline: true, userId: 'owner-offline' })
    expect(materialMocks.saveDraft.mock.calls[0][0].value.title).toBe('Material pendiente offline')
    expect(materialMocks.create).not.toHaveBeenCalled()
    expect(screen.getAllByText(/Se enviará cuando vuelva la conexión/).length).toBeGreaterThan(0)
  })

  it('automatically sends a queued new material when the connection returns', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="owner-reconnect" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Material recuperado al volver online' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Material de prueba que se sincroniza al recuperar la conexión.' } })
    await submitMaterial()
    await screen.findAllByText(/Se enviará cuando vuelva la conexión/)

    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    fireEvent(window, new Event('online'))

    expect(await screen.findByRole('heading', { name: 'Anuncio enviado a revisión' })).toBeInTheDocument()
    expect(materialMocks.create).toHaveBeenCalledOnce()
    expect(materialMocks.removeDraft).toHaveBeenCalledOnce()
  })

  it('opens an owned material from its offline snapshot and syncs the pending edit', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    materialMocks.fetchMine.mockRejectedValue(new Error('offline'))
    materialMocks.readOwned.mockResolvedValue([{
      id: 'material-offline', slug: 'material-offline', title: 'Nombre del servidor', category: 'cemento',
      description: 'Descripción guardada previamente para abrir el anuncio sin conexión.',
      province: 'La Habana', municipality: 'Playa', coordinates: null, availability: 'available',
      price: 12, currency: 'USD', phone: null, whatsapp: null, photoUrls: [], photoPaths: [],
      status: 'pending_review', updatedAt: '2026-11-30T12:00:00.000Z',
    }])
    materialMocks.readDraft.mockResolvedValue({
      kind: 'material', userId: 'owner-offline-edit', id: 'edit:material-offline', targetId: 'material-offline',
      updatedAt: '2026-11-30T12:00:00.000Z', photos: [], submitWhenOnline: true,
      value: { title: 'Nombre editado sin conexión', category: 'cemento', description: 'Descripción editada y pendiente de enviar al recuperar la red.', province: 'La Habana', municipality: 'Playa', coordinates: null, price: '18', currency: 'USD', availability: 'available', phone: '', whatsapp: '', photoPaths: [], photoPreviews: [], removedPhotoPaths: [], step: 1, newListingToken: 'stable-token' },
    })

    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="owner-offline-edit" listingId="material-offline" />)
    await waitFor(() => expect(screen.getByLabelText('Nombre del producto')).toHaveValue('Nombre editado sin conexión'))
    expect(screen.getByText(/Cambios pendientes/)).toBeInTheDocument()

    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    fireEvent(window, new Event('online'))
    await waitFor(() => expect(materialMocks.update).toHaveBeenCalledWith('material-offline', expect.objectContaining({ title: 'Nombre editado sin conexión', price: 18 })))
  })

  it('offers CUP and saves the chosen currency with the material listing', async () => {
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="owner-1" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Cemento de prueba' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    await advanceMaterialTo(3)
    expect(Array.from((screen.getByLabelText('Moneda') as HTMLSelectElement).options).map((option) => option.value)).toEqual(['USD', 'CUP'])
    fireEvent.change(screen.getByLabelText('Moneda'), { target: { value: 'CUP' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción válida para probar precio en pesos cubanos.' } })
    await submitMaterial()
    await waitFor(() => expect(materialMocks.create).toHaveBeenCalledWith(expect.objectContaining({ currency: 'CUP' }), expect.any(String)))
  })

  it.each(['EUR', 'MIXED'] as const)('preserves historical %s currency while editing an existing material listing', async (currency) => {
    materialMocks.fetchMine.mockResolvedValue([{
      id: 'listing-legacy',
      slug: 'legacy-material',
      title: 'Material histórico',
      category: 'cemento',
      description: 'Anuncio antiguo que conserva la moneda original.',
      price: 20,
      currency,
      province: 'La Habana',
      availability: 'available',
      phone: null,
      whatsapp: null,
      photoUrls: [],
      photoPaths: [],
      status: 'published',
      updatedAt: '2026-11-27T00:00:00.000Z',
    }])
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="owner-1" listingId="listing-legacy" />)

    await waitFor(() => expect(screen.getByLabelText('Moneda')).toHaveValue(currency))
    expect(Array.from((screen.getByLabelText('Moneda') as HTMLSelectElement).options).map((option) => option.value)).toEqual(['USD', 'CUP', currency])
    const historicalOption = (screen.getByLabelText('Moneda') as HTMLSelectElement).selectedOptions[0]
    expect(historicalOption.textContent).toBe(currency === 'EUR' ? 'EUR (anuncio existente)' : 'Variable / acordar (anuncio existente)')
  })

  it('keeps the last manually saved material draft when exiting unsaved changes', async () => {
    const back = vi.fn()
    vi.stubGlobal('confirm', vi.fn(() => true))
    render(<MaterialListingSubmissionPage onBack={back} onRequireLogin={vi.fn()} userId="owner-1" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Cemento guardado' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
    await waitFor(() => expect(materialMocks.saveDraft).toHaveBeenCalledOnce())
    expect(materialMocks.saveDraft.mock.calls[0][0].value.title).toBe('Cemento guardado')
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Cambio no guardado' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salir sin guardar' }))
    expect(back).toHaveBeenCalledOnce()
    expect(materialMocks.removeDraft).not.toHaveBeenCalled()
  })

  it('requires a province and municipality before leaving the location step', async () => {
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Material de ubicación QA' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Ubicación' })).toBeVisible())
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(screen.getByRole('heading', { level: 2, name: 'Ubicación' })).toBeVisible()
    expect(screen.getByLabelText('Provincia')).toBeInvalid()
  })

  it('prepares a selected batch as WebP, previews it and saves every photo in order', async () => {
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Material de prueba QA' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción de prueba suficientemente larga para el anuncio.' } })
    await advanceMaterialTo(4)
    fireEvent.change(screen.getByLabelText(/Fotos del producto/), { target: { files: [
      new File(['one'], 'producto-1.jpg', { type: 'image/jpeg' }),
      new File(['two'], 'producto-2.png', { type: 'image/png' }),
    ] } })

    expect(await screen.findByText('Preparando tus fotos…')).toBeInTheDocument()
    expect(await screen.findByText('2 de 10 fotos. La primera será la portada del anuncio.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(2))
    expect(materialMocks.compressPhoto).toHaveBeenCalledTimes(2)

    await submitMaterial()
    await waitFor(() => expect(materialMocks.uploadPhotos).toHaveBeenCalledWith('listing-qa', [
      expect.objectContaining({ name: 'producto-1.webp', type: 'image/webp' }),
      expect.objectContaining({ name: 'producto-2.webp', type: 'image/webp' }),
    ], 0))
    expect(materialMocks.update).toHaveBeenCalledWith('listing-qa', expect.objectContaining({
      photoPaths: ['owner/listing/photo-1.webp', 'owner/listing/photo-2.webp'],
    }))
    expect(await screen.findByRole('heading', { name: 'Anuncio enviado a revisión' })).toBeInTheDocument()
  })

  it('saves the selected coordinates with the material listing', async () => {
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Material con ubicación QA' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'Santiago de Cuba' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción de prueba con más de veinte caracteres para guardar.' } })
    await advanceMaterialTo(2)
    if (!(screen.getByLabelText('Municipio') as HTMLSelectElement).value) fireEvent.change(screen.getByLabelText('Municipio'), { target: { value: 'Santiago de Cuba' } })
    fireEvent.click(screen.getByRole('button', { name: 'Marcar punto' }))
    await submitMaterial()

    await waitFor(() => expect(materialMocks.create).toHaveBeenCalledWith(expect.objectContaining({ municipality: 'Santiago de Cuba', coordinates: { latitude: 20.01234, longitude: -75.81234 } }), expect.any(String)))
    await waitFor(() => expect(materialMocks.update).toHaveBeenCalledWith('listing-qa', expect.objectContaining({ municipality: 'Santiago de Cuba', coordinates: { latitude: 20.01234, longitude: -75.81234 } })))
  })

  it('shows signed previews for the owner photos already saved on the listing', async () => {
    const photoPath = '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.webp'
    const listingId = '22222222-2222-4222-8222-222222222222'
    const signedUrl = 'https://example.supabase.co/storage/v1/object/sign/material-listings/photo.webp?token=temporary'
    materialMocks.fetchMine.mockResolvedValue([{
      id: listingId, title: 'Anuncio con fotos guardadas', category: 'cemento',
      description: 'Descripción suficientemente larga para editar este anuncio.',
      province: 'La Habana', municipality: 'Playa', availability: 'available', price: null, currency: 'USD',
      phone: null, whatsapp: null, photoPaths: [photoPath], status: 'pending_review',
    }])
    materialMocks.createPreviews.mockResolvedValue({ photos: [{ path: photoPath, url: signedUrl }], unavailableCount: 0 })

    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" listingId={listingId} />)

    await screen.findByRole('heading', { name: 'Edita tu anuncio' })
    expect(screen.getByLabelText('Municipio')).toHaveValue('Playa')
    await advanceMaterialTo(4)
    const image = await screen.findByRole('img', { name: 'Fotos del producto, foto 1' })
    expect(image).toHaveAttribute('src', signedUrl)
    expect(materialMocks.createPreviews).toHaveBeenCalledWith(listingId, [photoPath])
  })

  it('re-signs photo paths restored from a stale edit draft when its preview list is incomplete', async () => {
    const listingId = '22222222-2222-4222-8222-222222222222'
    const firstPhoto = '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.webp'
    const secondPhoto = '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/44444444-4444-4444-8444-444444444444.webp'
    materialMocks.fetchMine.mockResolvedValue([{
      id: listingId, title: 'Anuncio con fotos guardadas', category: 'cemento',
      description: 'Descripción suficientemente larga para editar este anuncio.',
      province: 'La Habana', municipality: 'Playa', availability: 'available', price: null, currency: 'USD',
      phone: null, whatsapp: null, photoPaths: [firstPhoto], status: 'pending_review',
    }])
    materialMocks.readDraft.mockResolvedValue({
      id: `edit:${listingId}`, kind: 'material', userId: 'test-user', updatedAt: '2026-11-30T00:00:00.000Z',
      photos: [], submitWhenOnline: false,
      value: {
        title: 'Anuncio con foto nueva', category: 'cemento',
        description: 'Descripción suficientemente larga para editar este anuncio.',
        province: 'La Habana', municipality: 'Playa', price: '', currency: 'USD', availability: 'available',
        photoPaths: [firstPhoto, secondPhoto], photoPreviews: [{ path: firstPhoto, url: 'https://expired.example/first' }],
      },
    })
    materialMocks.createPreviews.mockImplementation(async (_id: string, paths: string[]) => ({
      photos: paths.map((path) => ({ path, url: `https://signed.example/${path}` })), unavailableCount: 0,
    }))

    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" listingId={listingId} />)
    await screen.findByRole('heading', { name: 'Edita tu anuncio' })
    await advanceMaterialTo(4)

    expect(await screen.findAllByRole('img')).toHaveLength(2)
    expect(screen.getByRole('img', { name: 'Fotos del producto, foto 2' })).toHaveAttribute('src', `https://signed.example/${secondPhoto}`)
  })

  it('does not recreate the edit draft after a successful update submission', async () => {
    const listingId = 'material-edit-qa'
    materialMocks.fetchMine.mockResolvedValue([{
      id: listingId, title: 'Anuncio para editar', category: 'cemento',
      description: 'Descripción suficientemente larga para editar este anuncio.',
      province: 'La Habana', municipality: 'Playa', availability: 'available', price: null, currency: 'USD',
      phone: null, whatsapp: null, photoUrls: [], photoPaths: [], status: 'pending_review',
    }])
    materialMocks.uploadPhotos.mockResolvedValue(['owner/listing/photo-new.webp'])

    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" listingId={listingId} />)
    await screen.findByRole('heading', { name: 'Edita tu anuncio' })
    await new Promise((resolve) => window.setTimeout(resolve, 250))
    expect(materialMocks.saveDraft).not.toHaveBeenCalled()
    await advanceMaterialTo(4)
    fireEvent.change(screen.getByLabelText(/Fotos del producto/), { target: { files: [new File(['photo'], 'producto.jpg', { type: 'image/jpeg' })] } })
    await screen.findByText('1 de 10 fotos. La primera será la portada del anuncio.')
    await waitFor(() => expect(materialMocks.saveDraft).toHaveBeenCalled())

    await advanceMaterialTo(5)
    const autosaveCountBeforeSubmit = materialMocks.saveDraft.mock.calls.length
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByRole('heading', { name: 'Cambios enviados a revisión' })).toBeInTheDocument()
    await new Promise((resolve) => window.setTimeout(resolve, 250))

    expect(materialMocks.removeDraft).toHaveBeenCalledWith('material', 'test-user', `edit:${listingId}`)
    expect(materialMocks.saveDraft).toHaveBeenCalledTimes(autosaveCountBeforeSubmit)
  })

  it('does not submit while the selected photos are still being prepared', async () => {
    let resolveCompression!: (photo: File) => void
    materialMocks.compressPhoto.mockReturnValueOnce(new Promise<File>((resolve) => { resolveCompression = resolve }))
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Material de prueba QA' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción de prueba suficientemente larga para el anuncio.' } })
    await advanceMaterialTo(4)
    fireEvent.change(screen.getByLabelText(/Fotos del producto/), { target: { files: [new File(['one'], 'producto.jpg', { type: 'image/jpeg' })] } })

    const submit = screen.getByRole('button', { name: 'Continuar' })
    expect(submit).toBeDisabled()
    fireEvent.submit(submit.closest('form')!)
    expect(await screen.findByRole('alert')).toHaveTextContent('Espera a que terminen de prepararse las fotos antes de enviar.')
    expect(materialMocks.create).not.toHaveBeenCalled()
    resolveCompression(new File(['one'], 'producto.webp', { type: 'image/webp' }))
  })

  it('adds no partial batch when preparation fails and lets the user retry it', async () => {
    materialMocks.compressPhoto
      .mockImplementationOnce(async (file: File) => new File([file], 'producto-1.webp', { type: 'image/webp' }))
      .mockRejectedValueOnce(new Error('CATALOG_PHOTO_COMPRESSION_FAILED'))
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Material de prueba QA' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción de prueba suficientemente larga para el anuncio.' } })
    await advanceMaterialTo(4)
    fireEvent.change(screen.getByLabelText(/Fotos del producto/), { target: { files: [
      new File(['one'], 'producto-1.jpg', { type: 'image/jpeg' }),
      new File(['two'], 'producto-2.png', { type: 'image/png' }),
    ] } })

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron preparar todas las fotos. No se añadió ninguna; vuelve a intentarlo.')
    expect(screen.getByText('0 de 10 fotos. La primera será la portada del anuncio.')).toBeInTheDocument()
    expect(screen.queryAllByRole('img')).toHaveLength(0)

    fireEvent.change(screen.getByLabelText(/Fotos del producto/), { target: { files: [new File(['retry'], 'producto-reintento.jpg', { type: 'image/jpeg' })] } })
    expect(await screen.findByText('1 de 10 fotos. La primera será la portada del anuncio.')).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'Fotos del producto, foto 1' })).toBeInTheDocument()
  })

  it('keeps the draft and prepared photos when upload fails, then retries without duplicating the listing', async () => {
    materialMocks.uploadPhotos
      .mockRejectedValueOnce(new Error('MATERIAL_PHOTO_UPLOAD_FAILED'))
      .mockResolvedValueOnce(['owner/listing/photo-1.webp'])
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Material de prueba QA' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción de prueba suficientemente larga para el anuncio.' } })
    await advanceMaterialTo(4)
    fireEvent.change(screen.getByLabelText(/Fotos del producto/), { target: { files: [new File(['one'], 'producto.jpg', { type: 'image/jpeg' })] } })
    await screen.findByText('1 de 10 fotos. La primera será la portada del anuncio.')

    await submitMaterial()
    expect(await screen.findByRole('alert')).toHaveTextContent('El anuncio quedó guardado como pendiente, pero no se pudieron cargar las fotos. Vuelve a intentarlo para adjuntarlas.')
    expect(materialMocks.create).toHaveBeenCalledTimes(1)
    await advanceMaterialTo(4)
    expect(await screen.findByRole('img', { name: 'Fotos del producto, foto 1' })).toBeInTheDocument()

    await advanceMaterialTo(5)
    fireEvent.click(screen.getByRole('button', { name: 'Enviar a revisión' }))
    expect(await screen.findByRole('heading', { name: 'Anuncio enviado a revisión' })).toBeInTheDocument()
    expect(materialMocks.create).toHaveBeenCalledTimes(1)
    expect(materialMocks.uploadPhotos).toHaveBeenCalledTimes(2)
    expect(materialMocks.update).toHaveBeenCalledWith('listing-qa', expect.objectContaining({ photoPaths: ['owner/listing/photo-1.webp'] }))
  })

  it('reuses the same slug when creating again after an ambiguous create failure', async () => {
    materialMocks.create
      .mockRejectedValueOnce(new Error('MATERIAL_LISTING_CREATE_FAILED'))
      .mockResolvedValueOnce('listing-recovered')
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Material de prueba QA' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción de prueba suficientemente larga para el anuncio.' } })

    await submitMaterial()
    expect(await screen.findByRole('alert')).toHaveTextContent(/no se pudo confirmar el guardado/i)
    const firstSlug = materialMocks.create.mock.calls[0]?.[1]
    expect(firstSlug).toMatch(/^material-de-prueba-qa-[0-9a-f]{32}$/)

    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Título ajustado al reintentar' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar a revisión' }))
    expect(await screen.findByRole('heading', { name: 'Anuncio enviado a revisión' })).toBeInTheDocument()
    expect(materialMocks.create).toHaveBeenCalledTimes(2)
    expect(materialMocks.create.mock.calls[1]?.[1]).toBe(firstSlug)
  })

  it('keeps uploaded photo paths and reuses them after an ambiguous listing update error', async () => {
    materialMocks.update
      .mockRejectedValueOnce(new Error('MATERIAL_LISTING_UPDATE_FAILED'))
      .mockResolvedValueOnce(undefined)
    render(<MaterialListingSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del producto'), { target: { value: 'Material de prueba QA' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción de prueba suficientemente larga para el anuncio.' } })
    await advanceMaterialTo(4)
    fireEvent.change(screen.getByLabelText(/Fotos del producto/), { target: { files: [new File(['one'], 'producto.jpg', { type: 'image/jpeg' })] } })
    await screen.findByText('1 de 10 fotos. La primera será la portada del anuncio.')

    await submitMaterial()
    expect(await screen.findByRole('alert')).toHaveTextContent(/no se pudo confirmar el guardado/i)
    expect(materialMocks.removePhotos).not.toHaveBeenCalled()
    expect(materialMocks.uploadPhotos).toHaveBeenCalledTimes(1)
    expect(materialMocks.createPreviews).toHaveBeenCalledWith('listing-qa', ['owner/listing/photo-1.webp', 'owner/listing/photo-2.webp'])

    fireEvent.click(screen.getByRole('button', { name: 'Enviar a revisión' }))
    expect(await screen.findByRole('heading', { name: 'Anuncio enviado a revisión' })).toBeInTheDocument()
    expect(materialMocks.uploadPhotos).toHaveBeenCalledTimes(1)
    expect(materialMocks.update).toHaveBeenLastCalledWith('listing-qa', expect.objectContaining({
      photoPaths: ['owner/listing/photo-1.webp', 'owner/listing/photo-2.webp'],
    }))
  })
})
