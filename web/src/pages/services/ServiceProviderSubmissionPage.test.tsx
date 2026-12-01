import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ServiceProviderSubmissionPage } from './ServiceProviderSubmissionPage'

const serviceMocks = vi.hoisted(() => ({
  create: vi.fn(),
  fetchMine: vi.fn(),
  compressPhoto: vi.fn(),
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

vi.mock('../../modules/home-services/homeServiceRepository', () => ({
  createHomeServiceProvider: serviceMocks.create,
  fetchMyHomeServiceProviders: serviceMocks.fetchMine,
  updateHomeServiceProvider: serviceMocks.update,
}))
vi.mock('../publish/marketplaceDraftStorage', () => ({
  saveMarketplaceDraft: serviceMocks.saveDraft,
  readMarketplaceDraft: serviceMocks.readDraft,
  removeMarketplaceDraft: serviceMocks.removeDraft,
  readOwnedMarketplaceSnapshot: serviceMocks.readOwned,
  saveOwnedMarketplaceSnapshot: serviceMocks.saveOwned,
  removeOwnedMarketplaceSnapshot: serviceMocks.removeOwned,
}))

vi.mock('../../modules/home-services/homeServicePhotos', () => ({
  HOME_SERVICE_PHOTO_MAX_BYTES: 5 * 1024 * 1024,
  HOME_SERVICE_PHOTO_MAX_COUNT: 10,
  compressHomeServicePhoto: serviceMocks.compressPhoto,
  isHomeServicePhotoPath: (value: string) => value.endsWith('.webp'),
  removeUnattachedHomeServicePhotos: serviceMocks.removePhotos,
  uploadHomeServicePhotos: serviceMocks.uploadPhotos,
  validateHomeServicePhotoFiles: (files: readonly File[], existing: number) => existing + files.length > 10 ? 'TOO_MANY' : null,
}))
vi.mock('../publish/PublicationLocationField', () => ({
  PublicationLocationField: ({ province, municipality, onProvinceChange, onMunicipalityChange, onCoordinatesChange }: { province: string; municipality: string; onProvinceChange: (value: string) => void; onMunicipalityChange: (value: string) => void; onCoordinatesChange: (latitude: number, longitude: number) => void }) => <div><label>Provincia<select required value={province} onChange={(event) => onProvinceChange(event.target.value)}><option value="">Selecciona</option><option value="La Habana">La Habana</option></select></label><label>Municipio<select required value={municipality} onChange={(event) => onMunicipalityChange(event.target.value)}><option value="">Selecciona</option><option value="Playa">Playa</option></select></label><button type="button" onClick={() => onCoordinatesChange(23.12345, -82.34567)}>Marcar punto</button></div>,
}))

async function advanceServiceTo(targetStep: number) {
  const labels = ['Servicio', 'Zona y mapa', 'Fotos', 'Contacto']
  const currentHeading = screen.getByRole('heading', { level: 2 }).textContent ?? ''
  let current = labels.indexOf(currentHeading) + 1
  if (current < 1) current = 1
  while (current < targetStep) {
    if (current === 2 && !(screen.getByLabelText('Municipio') as HTMLSelectElement).value) fireEvent.change(screen.getByLabelText('Municipio'), { target: { value: 'Playa' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: labels[current] })).toBeVisible())
    current += 1
  }
}

async function submitService() {
  await advanceServiceTo(4)
  fireEvent.submit(document.querySelector('form')!)
}

describe('ServiceProviderSubmissionPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
  })
  beforeEach(() => {
    vi.clearAllMocks()
    serviceMocks.fetchMine.mockResolvedValue([])
    serviceMocks.readDraft.mockResolvedValue(null)
    serviceMocks.readOwned.mockResolvedValue(null)
    serviceMocks.saveDraft.mockResolvedValue(undefined)
    serviceMocks.removeDraft.mockResolvedValue(undefined)
    serviceMocks.saveOwned.mockResolvedValue(undefined)
    serviceMocks.removeOwned.mockResolvedValue(undefined)
    serviceMocks.compressPhoto.mockImplementation(async (file: File) => new File([file], file.name.replace(/\.[^.]+$/, '.webp'), { type: 'image/webp' }))
    serviceMocks.create.mockResolvedValue(undefined)
    serviceMocks.update.mockResolvedValue(undefined)
    serviceMocks.uploadPhotos.mockResolvedValue(['owner/photo-1.webp', 'owner/photo-2.webp'])
    serviceMocks.removePhotos.mockResolvedValue(undefined)
  })

  it('requires the service name before advancing from the first step', () => {
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(screen.getByRole('heading', { level: 2, name: /^Servicio$/ })).toBeVisible()
    expect(screen.getByLabelText('Nombre del profesional o negocio')).toBeInvalid()
  })

  it('returns to my profiles after sending a new profile, not to the publish selector', async () => {
    const onBack = vi.fn()
    const onSubmitted = vi.fn()
    render(<ServiceProviderSubmissionPage onBack={onBack} onSubmitted={onSubmitted} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Servicio QA para retorno' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción QA del servicio con detalle suficiente para revisión.' } })

    await submitService()
    expect(await screen.findByText('Perfil enviado a revisión')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Volver a mis perfiles' }))

    expect(onSubmitted).toHaveBeenCalledOnce()
    expect(onBack).not.toHaveBeenCalled()
  })

  it('loads and updates an owned published service for moderation again', async () => {
    serviceMocks.fetchMine.mockResolvedValue([{
      id: 'published-service', slug: 'plomeria-playa', displayName: 'Plomería en Playa',
      category: 'plomeria', description: 'Reparación de tuberías y mantenimiento residencial.',
      province: 'La Habana', municipalities: ['Playa'], coordinates: { latitude: 23.1, longitude: -82.4 },
      phone: null, whatsapp: null, galleryUrls: [], galleryReferences: [],
      updatedAt: '2026-11-30T12:00:00.000Z', status: 'published',
    }])
    const onSubmitted = vi.fn()
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onSubmitted={onSubmitted} onRequireLogin={vi.fn()} userId="owner" profileId="published-service" />)

    expect(await screen.findByDisplayValue('Plomería en Playa')).toBeInTheDocument()
    expect(screen.queryByText('Este perfil no se puede editar desde aquí.')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Reparación de tuberías y mantenimiento de viviendas.' } })
    await submitService()

    await waitFor(() => expect(serviceMocks.update).toHaveBeenCalledWith('published-service', expect.objectContaining({
      displayName: 'Plomería en Playa',
      description: 'Reparación de tuberías y mantenimiento de viviendas.',
    })))
    fireEvent.click(screen.getByRole('button', { name: 'Volver a mis perfiles' }))
    expect(onSubmitted).toHaveBeenCalledOnce()
  })

  it('does not recreate the edit draft after a successful update submission', async () => {
    const profileId = 'service-edit-qa'
    serviceMocks.fetchMine.mockResolvedValue([{
      id: profileId, slug: 'plomeria-playa', displayName: 'Plomería en Playa',
      category: 'plomeria', description: 'Reparación de tuberías y mantenimiento residencial.',
      province: 'La Habana', municipalities: ['Playa'], coordinates: { latitude: 23.1, longitude: -82.4 },
      phone: null, whatsapp: null, galleryUrls: [], galleryReferences: [],
      updatedAt: '2026-11-30T12:00:00.000Z', status: 'published',
    }])

    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="owner" profileId={profileId} />)
    await screen.findByDisplayValue('Plomería en Playa')
    await new Promise((resolve) => window.setTimeout(resolve, 250))
    expect(serviceMocks.saveDraft).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Reparación de tuberías y mantenimiento de viviendas.' } })
    await waitFor(() => expect(serviceMocks.saveDraft).toHaveBeenCalled())
    await advanceServiceTo(4)
    const autosaveCountBeforeSubmit = serviceMocks.saveDraft.mock.calls.length
    fireEvent.submit(document.querySelector('form')!)

    expect(await screen.findByText('Perfil enviado a revisión')).toBeInTheDocument()
    await new Promise((resolve) => window.setTimeout(resolve, 250))

    expect(serviceMocks.removeDraft).toHaveBeenCalledWith('service', 'owner', `edit:${profileId}`)
    expect(serviceMocks.saveDraft).toHaveBeenCalledTimes(autosaveCountBeforeSubmit)
  })

  it('keeps a requested service submission locally while offline', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="owner-offline" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Servicio pendiente offline' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Servicio preparado sin conexión para validar la cola local.' } })
    await submitService()

    await waitFor(() => expect(serviceMocks.saveDraft).toHaveBeenCalledOnce())
    expect(serviceMocks.saveDraft.mock.calls[0][0]).toMatchObject({ submitWhenOnline: true, userId: 'owner-offline' })
    expect(serviceMocks.saveDraft.mock.calls[0][0].value.displayName).toBe('Servicio pendiente offline')
    expect(serviceMocks.create).not.toHaveBeenCalled()
    expect(screen.getAllByText(/Se enviará cuando vuelva la conexión/).length).toBeGreaterThan(0)
  })

  it('automatically sends a queued new service when the connection returns', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="owner-reconnect" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Servicio recuperado al volver online' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Servicio de prueba que se sincroniza al recuperar la conexión.' } })
    await submitService()
    await screen.findAllByText(/Se enviará cuando vuelva la conexión/)

    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    fireEvent(window, new Event('online'))

    expect(await screen.findByText('Perfil enviado a revisión')).toBeInTheDocument()
    expect(serviceMocks.create).toHaveBeenCalledOnce()
    expect(serviceMocks.removeDraft).toHaveBeenCalledOnce()
  })

  it('opens an owned service from its offline snapshot and syncs the pending edit', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    serviceMocks.fetchMine.mockRejectedValue(new Error('offline'))
    serviceMocks.readOwned.mockResolvedValue([{
      id: 'profile-offline', displayName: 'Nombre del servidor', category: 'plomeria',
      description: 'Descripción guardada previamente para abrir el perfil sin conexión.',
      province: 'La Habana', municipalities: ['Playa'], coordinates: null,
      phone: null, whatsapp: null, galleryReferences: [], galleryUrls: [], status: 'pending_review',
    }])
    serviceMocks.readDraft.mockResolvedValue({
      kind: 'service', userId: 'owner-offline-edit', id: 'edit:profile-offline', targetId: 'profile-offline',
      updatedAt: '2026-11-30T12:00:00.000Z', photos: [], submitWhenOnline: true,
      value: { displayName: 'Nombre editado sin conexión', category: 'plomeria', description: 'Descripción editada y pendiente de enviar al recuperar la red.', province: 'La Habana', municipality: 'Playa', municipalities: '', coordinates: null, phone: '', whatsapp: '', galleryReferences: [], galleryUrls: [], step: 1, newProviderId: 'profile-offline' },
    })

    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="owner-offline-edit" profileId="profile-offline" />)
    await waitFor(() => expect(screen.getByLabelText('Nombre del profesional o negocio')).toHaveValue('Nombre editado sin conexión'))
    expect(screen.getByText(/Cambios pendientes/)).toBeInTheDocument()

    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    fireEvent(window, new Event('online'))
    await waitFor(() => expect(serviceMocks.update).toHaveBeenCalledWith('profile-offline', expect.objectContaining({ displayName: 'Nombre editado sin conexión' })))
  })

  it('saves independent local drafts and keeps the last saved version when exiting', async () => {
    const back = vi.fn()
    vi.stubGlobal('confirm', vi.fn(() => true))
    const { unmount } = render(<ServiceProviderSubmissionPage onBack={back} onRequireLogin={vi.fn()} userId="owner-1" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Plomería guardada' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
    await waitFor(() => expect(serviceMocks.saveDraft).toHaveBeenCalledTimes(1))
    const firstId = serviceMocks.saveDraft.mock.calls[0][0].id
    expect(serviceMocks.saveDraft.mock.calls[0][0].value.displayName).toBe('Plomería guardada')
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Cambio sin guardar' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salir sin guardar' }))
    expect(back).toHaveBeenCalledOnce()
    expect(serviceMocks.removeDraft).not.toHaveBeenCalled()
    unmount()

    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="owner-1" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Otro servicio' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
    await waitFor(() => expect(serviceMocks.saveDraft).toHaveBeenCalledTimes(2))
    expect(serviceMocks.saveDraft.mock.calls[1][0].id).not.toBe(firstId)
  })

  it('requires a province and municipality before leaving the coverage step', async () => {
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Servicio de ubicación QA' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción suficientemente larga para validar la zona de cobertura.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Zona y mapa' })).toBeVisible())
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(screen.getByRole('heading', { level: 2, name: 'Zona y mapa' })).toBeVisible()
    expect(screen.getByLabelText('Provincia')).toBeInvalid()
  })

  it('previews a multi-photo selection and uploads every optimized image in order', async () => {
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:service-preview'), revokeObjectURL: vi.fn() })
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Electricista de prueba' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Servicio de prueba para verificar la carga de una galería completa.' } })
    await advanceServiceTo(3)
    const first = new File(['one'], 'trabajo-1.jpg', { type: 'image/jpeg' })
    const second = new File(['two'], 'trabajo-2.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Fotos de tus trabajos'), { target: { files: [first, second] } })

    expect(await screen.findByText('2 de 10 fotos. La primera será la portada del anuncio.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(2))
    await submitService()

    await waitFor(() => expect(serviceMocks.uploadPhotos).toHaveBeenCalledWith([
      expect.objectContaining({ name: 'trabajo-1.webp', type: 'image/webp' }),
      expect.objectContaining({ name: 'trabajo-2.webp', type: 'image/webp' }),
    ], 0))
    expect(serviceMocks.create).toHaveBeenCalledWith(expect.objectContaining({
      galleryUrls: ['owner/photo-1.webp', 'owner/photo-2.webp'],
    }), expect.any(String))
    expect(await screen.findByText('Perfil enviado a revisión')).toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('saves the selected coordinates with the service profile', async () => {
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Electricista de prueba' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Servicio de prueba con ubicación geográfica para el profesional.' } })
    await advanceServiceTo(2)
    if (!(screen.getByLabelText('Municipio') as HTMLSelectElement).value) fireEvent.change(screen.getByLabelText('Municipio'), { target: { value: 'Playa' } })
    fireEvent.click(screen.getByRole('button', { name: 'Marcar punto' }))
    await submitService()
    await waitFor(() => expect(serviceMocks.create).toHaveBeenCalledWith(expect.objectContaining({ coordinates: { latitude: 23.12345, longitude: -82.34567 } }), expect.any(String)))
  })

  it('does not create the profile when a multi-photo upload fails', async () => {
    serviceMocks.uploadPhotos.mockRejectedValue(new Error('HOME_SERVICE_PHOTO_UPLOAD_FAILED'))
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Electricista de prueba' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Servicio de prueba con error controlado en la carga de fotos.' } })
    await advanceServiceTo(3)
    fireEvent.change(screen.getByLabelText('Fotos de tus trabajos'), { target: { files: [new File(['one'], 'trabajo.jpg', { type: 'image/jpeg' })] } })
    await screen.findByText('1 de 10 fotos. La primera será la portada del anuncio.')
    await submitService()

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar todas las fotos. El perfil no se actualizó; vuelve a intentarlo.')
    expect(serviceMocks.create).not.toHaveBeenCalled()
  })

  it('cleans new photos only when the profile write is definitively rejected', async () => {
    serviceMocks.create.mockRejectedValueOnce(new Error('HOME_SERVICE_PROFILE_PERMISSION_DENIED'))
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Electricista de prueba' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Servicio de prueba con rechazo definitivo de permisos al guardar.' } })
    await advanceServiceTo(3)
    fireEvent.change(screen.getByLabelText('Fotos de tus trabajos'), { target: { files: [new File(['one'], 'trabajo.jpg', { type: 'image/jpeg' })] } })
    await screen.findByText('1 de 10 fotos. La primera será la portada del anuncio.')

    await submitService()

    expect(await screen.findByRole('alert')).toHaveTextContent(/permiso de la cuenta/i)
    expect(serviceMocks.removePhotos).toHaveBeenCalledWith(['owner/photo-1.webp', 'owner/photo-2.webp'])
    expect(await screen.findByText('1 de 10 fotos. La primera será la portada del anuncio.')).toBeInTheDocument()
  })

  it('preserves uploaded photos when the profile write response is ambiguous', async () => {
    serviceMocks.create.mockRejectedValueOnce(new Error('HOME_SERVICE_PROFILE_CREATE_FAILED'))
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Electricista de prueba' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Servicio de prueba con respuesta de red ambigua al guardar.' } })
    await advanceServiceTo(3)
    fireEvent.change(screen.getByLabelText('Fotos de tus trabajos'), { target: { files: [new File(['one'], 'trabajo.jpg', { type: 'image/jpeg' })] } })
    await screen.findByText('1 de 10 fotos. La primera será la portada del anuncio.')

    await submitService()

    expect(await screen.findByRole('alert')).toHaveTextContent(/no se pudo confirmar el guardado/i)
    expect(serviceMocks.removePhotos).not.toHaveBeenCalled()
    expect(screen.getByText('1 de 10 fotos. La primera será la portada del anuncio.')).toBeInTheDocument()
  })

  it('reuses the profile id and uploaded photos when retrying an ambiguous save', async () => {
    serviceMocks.create.mockRejectedValueOnce(new Error('HOME_SERVICE_PROFILE_CREATE_FAILED'))
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Electricista de prueba' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Servicio para comprobar el reintento seguro tras perder la respuesta de red.' } })
    await advanceServiceTo(3)
    fireEvent.change(screen.getByLabelText('Fotos de tus trabajos'), { target: { files: [new File(['one'], 'trabajo.jpg', { type: 'image/jpeg' })] } })
    await screen.findByText('1 de 10 fotos. La primera será la portada del anuncio.')

    await submitService()
    expect(await screen.findByRole('alert')).toHaveTextContent(/no se pudo confirmar el guardado/i)
    fireEvent.submit(document.querySelector('form')!)

    expect(await screen.findByText('Perfil enviado a revisión')).toBeInTheDocument()
    expect(serviceMocks.uploadPhotos).toHaveBeenCalledTimes(1)
    expect(serviceMocks.create).toHaveBeenCalledTimes(2)
    expect(serviceMocks.create.mock.calls[0][1]).toBe(serviceMocks.create.mock.calls[1][1])
    expect(serviceMocks.create.mock.calls[0][0].galleryUrls).toEqual(serviceMocks.create.mock.calls[1][0].galleryUrls)
  })

  it('prevents submission while photos are still being prepared', async () => {
    let resolveCompression!: (photo: File) => void
    serviceMocks.compressPhoto.mockReturnValueOnce(new Promise<File>((resolve) => { resolveCompression = resolve }))
    render(<ServiceProviderSubmissionPage onBack={vi.fn()} onRequireLogin={vi.fn()} userId="test-user" />)
    fireEvent.change(screen.getByLabelText('Nombre del profesional o negocio'), { target: { value: 'Electricista de prueba' } })
    fireEvent.change(screen.getByLabelText('Provincia'), { target: { value: 'La Habana' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Servicio de prueba mientras se prepara una foto seleccionada.' } })
    await advanceServiceTo(3)
    fireEvent.change(screen.getByLabelText('Fotos de tus trabajos'), { target: { files: [new File(['photo'], 'trabajo.jpg', { type: 'image/jpeg' })] } })

    expect(await screen.findByText('Preparando tus fotos…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
    fireEvent.submit(document.querySelector('form')!)

    expect(await screen.findByRole('alert')).toHaveTextContent('Espera a que terminen de prepararse las fotos antes de enviar.')
    expect(serviceMocks.create).not.toHaveBeenCalled()
    resolveCompression(new File(['photo'], 'trabajo.webp', { type: 'image/webp' }))
  })
})
