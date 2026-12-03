import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ServiceDirectoryPage } from './ServiceDirectoryPage'
import { fetchHomeServiceProvider, fetchHomeServiceProviders, fetchHomeServiceProvidersForMap, sendHomeServiceInquiry } from '../../modules/home-services/homeServiceRepository'

vi.mock('../../shared/hooks/useSEO', () => ({ useSEO: vi.fn() }))
vi.mock('../../shared/ui/MarketplaceContactActions', () => ({ MarketplaceContactActions: () => <div><button type="button">Contactar</button><button type="button">Consultar</button></div> }))
vi.mock('../../modules/home-services/homeServiceRepository', () => ({
  fetchHomeServiceProvider: vi.fn(),
  fetchHomeServiceProviders: vi.fn(),
  fetchHomeServiceProvidersForMap: vi.fn().mockResolvedValue([]),
  sendHomeServiceInquiry: vi.fn(),
}))
vi.mock('../../modules/marketplace/MarketplaceMapToggle', () => ({
  MarketplaceMapToggle: ({ onToggle }: { onToggle: () => void }) => <button type="button" onClick={onToggle}>Mostrar mapa</button>,
}))
vi.mock('../../modules/catalog-explorer/CatalogMap', () => ({
  CatalogMap: ({ listings, selectedListingId, selectedListingIds, onViewportChange, onSelectListing, onSelectCluster }: { listings: Array<{ id: string }>; selectedListingId?: string; selectedListingIds?: string[]; onViewportChange: (ids: string[]) => void; onSelectListing: (id: string) => void; onSelectCluster: (ids: string[]) => void }) => (
    <div>
      <span>Mapa con {listings.length} puntos</span>
      <output data-testid="map-selection">{[selectedListingId, ...(selectedListingIds ?? [])].filter(Boolean).join(',')}</output>
      <button type="button" onClick={() => onViewportChange(listings.slice(-1).map(({ id }) => id))}>Filtrar área visible</button>
      <button type="button" onClick={() => onSelectListing(listings[0]?.id ?? '')}>Seleccionar punto</button>
      <button type="button" onClick={() => onSelectCluster(listings.map(({ id }) => id))}>Seleccionar grupo</button>
    </div>
  ),
}))

const provider = {
  id: 'provider-1',
  slug: 'fontanero-centro',
  displayName: 'Fontanero del Centro',
  category: 'plomeria' as const,
  description: 'Reparación de tuberías y grifería.',
  province: 'La Habana',
  municipalities: ['Centro Habana'],
  coordinates: { latitude: 23.135, longitude: -82.383 },
  phone: null,
  whatsapp: null,
  galleryUrls: [] as string[],
  updatedAt: '2026-11-09T12:00:00.000Z',
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

describe('ServiceDirectoryPage filter loading', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/servicios')
    vi.mocked(fetchHomeServiceProvider).mockReset()
    vi.mocked(fetchHomeServiceProvider).mockResolvedValue(provider)
    vi.mocked(fetchHomeServiceProviders).mockReset()
    vi.mocked(fetchHomeServiceProviders).mockResolvedValue({ items: [provider], total: 1 })
    vi.mocked(fetchHomeServiceProvidersForMap).mockReset()
    vi.mocked(fetchHomeServiceProvidersForMap).mockResolvedValue([provider])
    vi.mocked(sendHomeServiceInquiry).mockReset()
  })

  it('shows filters before the shared service heading and puts the result total in that heading', async () => {
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)

    const heading = await screen.findByRole('heading', { level: 1, name: 'Servicios para el hogar' })
    const toolbar = document.querySelector('.marketplace-filter-toolbar')
    expect(toolbar).toBeInTheDocument()
    expect(toolbar!.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('1 profesional disponible')).toBeInTheDocument()
  })

  it('does not expose the portal map action while its catalog is inactive', async () => {
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} isActive={false} />)

    await screen.findByRole('searchbox', { name: 'Buscar servicio' })
    expect(screen.queryByRole('button', { name: 'Mostrar mapa' })).not.toBeInTheDocument()
  })

  it('renders the shared detail design with service-specific information', async () => {
    window.history.replaceState(null, '', '/servicios/fontanero-centro')
    vi.mocked(fetchHomeServiceProvider).mockResolvedValueOnce({ ...provider, galleryUrls: ['/service-one.webp', '/service-two.webp'] })
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)

    expect(await screen.findByRole('heading', { level: 1, name: 'Fontanero del Centro' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Volver al directorio' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Información del servicio' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Descripción del servicio' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Área de servicio' })).toBeInTheDocument()
    expect(screen.getByLabelText('Tu mensaje')).toHaveClass('marketplace-inquiry-textarea')
    expect(document.querySelector('.marketplace-contact-meta')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar consulta' })).toHaveClass('marketplace-inquiry-submit')
    expect(screen.getByRole('button', { name: 'Foto anterior' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Foto siguiente' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ver foto 2' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Volver al directorio' }))
    expect(window.location.pathname).toBe('/servicios')
  })

  it('blocks an empty or whitespace-only inquiry and enables a valid message', async () => {
    window.history.replaceState(null, '', '/servicios/fontanero-centro')
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)

    expect(await screen.findByRole('heading', { level: 1, name: 'Fontanero del Centro' })).toBeInTheDocument()
    const message = screen.getByLabelText('Tu mensaje')
    const button = screen.getByRole('button', { name: 'Enviar consulta' })
    expect(button).toBeDisabled()

    fireEvent.change(message, { target: { value: '          ' } })
    expect(button).toBeDisabled()
    fireEvent.submit(button.closest('form')!)
    expect(await screen.findByRole('alert')).toHaveTextContent(/escribe un mensaje de al menos 10 caracteres/i)
    expect(sendHomeServiceInquiry).not.toHaveBeenCalled()

    fireEvent.change(message, { target: { value: 'Necesito coordinar un trabajo.' } })
    expect(button).toBeEnabled()
  })

  it('does not show publish or account shortcuts in the directory header', async () => {
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Fontanero del Centro')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Publicar mi servicio' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mis perfiles' })).not.toBeInTheDocument()
  })

  it.each(['Contactar', 'Consultar'])('%s uses the direct contact action without navigating to the profile first', async (action) => {
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Fontanero del Centro')).toBeInTheDocument()
    const pushState = vi.spyOn(window.history, 'pushState')

    fireEvent.click(screen.getByRole('button', { name: action }))

    expect(window.location.pathname).toBe('/servicios')
    expect(pushState).not.toHaveBeenCalled()
    pushState.mockRestore()
  })

  it('keeps filters, map, and current results mounted while refreshing', async () => {
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Fontanero del Centro')).toBeInTheDocument()

    const initialPath = window.location.pathname
    const pushState = vi.spyOn(window.history, 'pushState')
    const nextRequest = deferred<{ items: typeof provider[]; total: number }>()
    vi.mocked(fetchHomeServiceProviders).mockReturnValueOnce(nextRequest.promise)
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar servicio' }), { target: { value: 'fontanero' } })

    expect(screen.getByRole('searchbox', { name: 'Buscar servicio' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mostrar mapa' })).toBeInTheDocument()
    expect(window.location.pathname).toBe(initialPath)
    expect(pushState).not.toHaveBeenCalled()
    expect(screen.getByText('Fontanero del Centro')).toBeInTheDocument()
    expect(screen.getByText('1 profesional disponible')).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Actualizando profesionales' })).toBeInTheDocument()
    expect(screen.queryByRole('main', { name: 'Cargando servicios' })).not.toBeInTheDocument()

    nextRequest.resolve({ items: [provider], total: 1 })
    await waitFor(() => expect(screen.getByText('Fontanero del Centro')).toBeInTheDocument())
    pushState.mockRestore()
  })

  it('shows the recent catalog immediately after navigating away and back while refreshing', async () => {
    const first = render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Fontanero del Centro')).toBeInTheDocument()
    first.unmount()

    const refresh = deferred<{ items: typeof provider[]; total: number }>()
    vi.mocked(fetchHomeServiceProviders).mockReturnValueOnce(refresh.promise)
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)

    expect(screen.getByText('Fontanero del Centro')).toBeInTheDocument()
    expect(screen.queryByRole('main', { name: 'Cargando servicios' })).not.toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Actualizando profesionales' })).toBeInTheDocument()
    refresh.resolve({ items: [provider], total: 1 })
  })

  it('keeps the catalog visible and its unchanged photo URL during refresh after reactivation', async () => {
    const originalPhoto = 'https://images.example/service-cover.webp'
    const initialProvider = { ...provider, galleryUrls: [originalPhoto] }
    vi.mocked(fetchHomeServiceProviders).mockResolvedValueOnce({ items: [initialProvider], total: 1 })
    const view = render(<ServiceDirectoryPage onRequireLogin={vi.fn()} isActive />)
    expect(await screen.findByText('Fontanero del Centro')).toBeInTheDocument()

    view.rerender(<ServiceDirectoryPage onRequireLogin={vi.fn()} isActive={false} />)
    const refresh = deferred<{ items: Array<typeof provider>; total: number }>()
    vi.mocked(fetchHomeServiceProviders).mockReturnValueOnce(refresh.promise)
    view.rerender(<ServiceDirectoryPage onRequireLogin={vi.fn()} isActive />)

    expect(screen.getByText('Fontanero del Centro')).toBeInTheDocument()
    expect(screen.queryByRole('main', { name: 'Cargando servicios' })).not.toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Actualizando profesionales' })).toBeInTheDocument()
    await waitFor(() => expect(fetchHomeServiceProviders).toHaveBeenCalledTimes(2))

    refresh.resolve({ items: [{ ...provider, galleryUrls: ['https://images.example/new-signed-cover.webp'] }], total: 1 })
    await waitFor(() => expect(document.querySelector('.catalog-card img')).toHaveAttribute('src', originalPhoto))
  })

  it('fetches a numbered server page instead of appending more professionals', async () => {
    vi.mocked(fetchHomeServiceProviders).mockResolvedValueOnce({ items: [provider], total: 31 })
    const nextRequest = deferred<{ items: Array<typeof provider>; total: number }>()
    vi.mocked(fetchHomeServiceProviders).mockReturnValueOnce(nextRequest.promise)
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Fontanero del Centro')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Paginación del catálogo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cargar más profesionales' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Página 2' }))
    expect(screen.getByText('Fontanero del Centro')).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Actualizando profesionales' })).toBeInTheDocument()
    expect(fetchHomeServiceProviders).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 15, pageSize: 15 }))

    const secondProvider = { ...provider, id: 'provider-2', slug: 'segundo', displayName: 'Segundo profesional' }
    nextRequest.resolve({ items: [secondProvider], total: 31 })
    expect(await screen.findByText('Segundo profesional')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Página 2' })).toHaveAttribute('aria-current', 'page')

    vi.mocked(fetchHomeServiceProviders).mockResolvedValueOnce({ items: [provider], total: 1 })
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar servicio' }), { target: { value: 'fontanero' } })
    await waitFor(() => expect(fetchHomeServiceProviders).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0, pageSize: 15 })))
    expect(await screen.findByText('Fontanero del Centro')).toBeInTheDocument()
  })

  it('uses all public coordinates and filters cards to the visible map area', async () => {
    const secondProvider = { ...provider, id: 'provider-2', slug: 'segundo', displayName: 'Segundo profesional', coordinates: { latitude: 20.02, longitude: -75.82 } }
    vi.mocked(fetchHomeServiceProviders).mockResolvedValueOnce({ items: [provider], total: 2 })
    vi.mocked(fetchHomeServiceProvidersForMap).mockResolvedValueOnce([provider, secondProvider])
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Fontanero del Centro')).toBeInTheDocument()
    const initialPath = window.location.pathname
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar mapa' }))
    expect(await screen.findByText('Mapa con 2 puntos')).toBeInTheDocument()
    expect(screen.getByTestId('map-selection')).toBeEmptyDOMElement()
    expect(document.querySelector('.catalog-card.is-map-selected')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar área visible' }))
    expect(screen.getByTestId('map-selection')).toBeEmptyDOMElement()
    expect(document.querySelector('.catalog-card.is-map-selected')).not.toBeInTheDocument()
    expect(await screen.findByText('Segundo profesional')).toBeInTheDocument()
    expect(screen.queryByText('Fontanero del Centro')).not.toBeInTheDocument()
    expect(screen.getByText('1 profesional en el área visible')).toBeInTheDocument()
    expect(fetchHomeServiceProvidersForMap).toHaveBeenCalledWith(expect.objectContaining({ province: undefined }))
    expect(window.location.pathname).toBe(initialPath)
  })

  it('selects a map point without navigating or outlining its card', async () => {
    const loadedCover = 'https://example.test/provider-loaded-cover.webp'
    const mapCover = 'https://example.test/provider-map-cover.webp'
    const providerWithLoadedCover = { ...provider, galleryUrls: [loadedCover] }
    const providerWithMapCover = { ...provider, galleryUrls: [mapCover] }
    const secondProvider = { ...provider, id: 'provider-2', slug: 'segundo', displayName: 'Segundo profesional' }
    vi.mocked(fetchHomeServiceProviders).mockResolvedValueOnce({ items: [providerWithLoadedCover], total: 2 })
    vi.mocked(fetchHomeServiceProvidersForMap).mockResolvedValueOnce([providerWithMapCover, secondProvider])
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)
    await screen.findByText('Fontanero del Centro')
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar mapa' }))
    await screen.findByText('Mapa con 2 puntos')
    const initialPath = window.location.pathname
    fireEvent.click(screen.getByRole('button', { name: 'Seleccionar punto' }))
    expect(screen.getByTestId('map-selection')).toHaveTextContent('provider-1')
    expect(screen.getByText('Fontanero del Centro')).toBeInTheDocument()
    expect(document.querySelector(`img[src="${loadedCover}"]`)).toBeInTheDocument()
    expect(document.querySelector(`img[src="${mapCover}"]`)).not.toBeInTheDocument()
    expect(screen.queryByText('Segundo profesional')).not.toBeInTheDocument()
    expect(document.querySelector('.catalog-card.is-map-selected')).not.toBeInTheDocument()
    expect(window.location.pathname).toBe(initialPath)
  })

  it('prioritizes the first two provider photos and defers the rest', async () => {
    const image = 'https://images.unsplash.com/photo-123?auto=format'
    vi.mocked(fetchHomeServiceProviders).mockResolvedValueOnce({
      items: [0, 1, 2].map((index) => ({
        ...provider,
        id: `provider-${index}`,
        slug: `provider-${index}`,
        displayName: `Profesional ${index}`,
        galleryUrls: [image],
      })),
      total: 3,
    })
    const { container } = render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)

    await screen.findByText('Profesional 0')
    const images = Array.from(container.querySelectorAll('img'))
    expect(images).toHaveLength(3)
    expect(images[0]).toHaveAttribute('loading', 'eager')
    expect(images[0]).toHaveAttribute('fetchpriority', 'high')
    expect(images[0].getAttribute('src')).toContain('w=420')
    expect(images[1]).toHaveAttribute('loading', 'eager')
    expect(images[1]).toHaveAttribute('fetchpriority', 'high')
    expect(images[2]).toHaveAttribute('loading', 'lazy')
    expect(images[2]).toHaveAttribute('fetchpriority', 'low')
  })

  it('shows the shared photo carousel when a provider has multiple photos', async () => {
    vi.mocked(fetchHomeServiceProviders).mockResolvedValueOnce({
      items: [{ ...provider, galleryUrls: ['https://example.com/service-1.jpg', 'https://example.com/service-2.jpg'] }],
      total: 1,
    })
    render(<ServiceDirectoryPage onRequireLogin={vi.fn()} />)

    expect(await screen.findByText('Fontanero del Centro')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Foto anterior' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Foto siguiente' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Fotos de Fontanero del Centro' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ver foto 2' })).toBeInTheDocument()
  })
})
