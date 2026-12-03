import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MaterialsMarketplacePage } from './MaterialsMarketplacePage'
import { fetchMaterialListing, fetchMaterialListings, fetchMaterialListingsForMap, sendMaterialInquiry } from '../../modules/materials/materialRepository'

vi.mock('../../shared/hooks/useSEO', () => ({ useSEO: vi.fn() }))
vi.mock('../../shared/ui/FeaturedHomeServicesSection', () => ({ FeaturedHomeServicesSection: () => null }))
vi.mock('../../shared/ui/MarketplaceContactActions', () => ({ MarketplaceContactActions: () => <div><button type="button">Contactar</button><button type="button">Consultar</button></div> }))
vi.mock('../../modules/materials/materialRepository', () => ({
  fetchMaterialListing: vi.fn(),
  fetchMaterialListings: vi.fn(),
  fetchMaterialListingsForMap: vi.fn().mockResolvedValue([]),
  sendMaterialInquiry: vi.fn(),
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

const listing = {
  id: 'material-1',
  slug: 'cemento-gris',
  title: 'Cemento gris',
  category: 'cemento' as const,
  description: 'Bolsa de cemento para construcción.',
  price: 12,
  currency: 'USD' as const,
  province: 'La Habana',
  municipality: null,
  coordinates: { latitude: 23.135, longitude: -82.383 },
  availability: 'available' as const,
  phone: null,
  whatsapp: null,
  photoUrls: [] as string[],
  updatedAt: '2026-11-09T12:00:00.000Z',
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

describe('MaterialsMarketplacePage filter loading', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/materiales')
    vi.mocked(fetchMaterialListing).mockReset()
    vi.mocked(fetchMaterialListing).mockResolvedValue(listing)
    vi.mocked(fetchMaterialListings).mockReset()
    vi.mocked(fetchMaterialListings).mockResolvedValue({ items: [listing], total: 1 })
    vi.mocked(fetchMaterialListingsForMap).mockReset()
    vi.mocked(fetchMaterialListingsForMap).mockResolvedValue([listing])
    vi.mocked(sendMaterialInquiry).mockReset()
  })

  it('shows filters before the shared materials heading and puts the result total in that heading', async () => {
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)

    const heading = await screen.findByRole('heading', { level: 1, name: 'Materiales de construcción' })
    const toolbar = document.querySelector('.marketplace-filter-toolbar')
    expect(toolbar).toBeInTheDocument()
    expect(toolbar!.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('1 anuncio disponible')).toBeInTheDocument()
  })

  it('does not expose the portal map action while its catalog is inactive', async () => {
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} isActive={false} />)

    await screen.findByRole('searchbox', { name: 'Buscar material' })
    expect(screen.queryByRole('button', { name: 'Mostrar mapa' })).not.toBeInTheDocument()
  })

  it('renders the shared detail design with material-specific information', async () => {
    window.history.replaceState(null, '', '/materiales/cemento-gris')
    vi.mocked(fetchMaterialListing).mockResolvedValueOnce({ ...listing, photoUrls: ['/material-one.webp', '/material-two.webp'] })
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)

    expect(await screen.findByRole('heading', { level: 1, name: 'Cemento gris' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('main', { name: 'Cargando anuncio' })).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Volver al catálogo' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Información del material' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Descripción del material' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Antes de comprar' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Contactar al vendedor' })).toBeInTheDocument()
    expect(screen.getByLabelText('Tu mensaje')).toHaveClass('marketplace-inquiry-textarea')
    expect(document.querySelector('.marketplace-contact-meta')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar consulta' })).toHaveClass('marketplace-inquiry-submit')
    expect(screen.getByRole('button', { name: 'Foto anterior' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Foto siguiente' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ver foto 2' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Volver al catálogo' }))
    expect(window.location.pathname).toBe('/materiales')
  })

  it('blocks an empty or whitespace-only inquiry and enables a valid message', async () => {
    window.history.replaceState(null, '', '/materiales/cemento-gris')
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)

    expect(await screen.findByRole('heading', { level: 1, name: 'Cemento gris' })).toBeInTheDocument()
    const message = screen.getByLabelText('Tu mensaje')
    const button = screen.getByRole('button', { name: 'Enviar consulta' })
    expect(button).toBeDisabled()

    fireEvent.change(message, { target: { value: '          ' } })
    expect(button).toBeDisabled()
    fireEvent.submit(button.closest('form')!)
    expect(await screen.findByRole('alert')).toHaveTextContent(/escribe un mensaje de al menos 10 caracteres/i)
    expect(sendMaterialInquiry).not.toHaveBeenCalled()

    fireEvent.change(message, { target: { value: 'Necesito más detalles del material.' } })
    expect(button).toBeEnabled()
  })

  it('does not show publish or account shortcuts in the catalog header', async () => {
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Cemento gris')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Vender materiales' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mis anuncios' })).not.toBeInTheDocument()
  })

  it.each(['Contactar', 'Consultar'])('%s uses the direct contact action without navigating to the listing first', async (action) => {
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Cemento gris')).toBeInTheDocument()
    const pushState = vi.spyOn(window.history, 'pushState')

    fireEvent.click(screen.getByRole('button', { name: action }))

    expect(window.location.pathname).toBe('/materiales')
    expect(pushState).not.toHaveBeenCalled()
    pushState.mockRestore()
  })

  it('keeps filters, map, and current results mounted while refreshing', async () => {
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Cemento gris')).toBeInTheDocument()

    const initialPath = window.location.pathname
    const pushState = vi.spyOn(window.history, 'pushState')
    const nextRequest = deferred<{ items: Array<typeof listing>; total: number }>()
    vi.mocked(fetchMaterialListings).mockReturnValueOnce(nextRequest.promise)
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar material' }), { target: { value: 'cemento' } })

    expect(screen.getByRole('searchbox', { name: 'Buscar material' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mostrar mapa' })).toBeInTheDocument()
    expect(window.location.pathname).toBe(initialPath)
    expect(pushState).not.toHaveBeenCalled()
    expect(screen.getByText('Cemento gris')).toBeInTheDocument()
    expect(screen.getByText('1 anuncio disponible')).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Actualizando materiales' })).toBeInTheDocument()
    expect(screen.queryByRole('main', { name: 'Cargando materiales' })).not.toBeInTheDocument()

    nextRequest.resolve({ items: [listing], total: 1 })
    await waitFor(() => expect(screen.getByText('Cemento gris')).toBeInTheDocument())
    pushState.mockRestore()
  })

  it('shows the recent catalog immediately after navigating away and back while refreshing', async () => {
    const first = render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Cemento gris')).toBeInTheDocument()
    first.unmount()

    const refresh = deferred<{ items: typeof listing[]; total: number }>()
    vi.mocked(fetchMaterialListings).mockReturnValueOnce(refresh.promise)
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)

    expect(screen.getByText('Cemento gris')).toBeInTheDocument()
    expect(screen.queryByRole('main', { name: 'Cargando materiales' })).not.toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Actualizando materiales' })).toBeInTheDocument()
    refresh.resolve({ items: [listing], total: 1 })
  })

  it('keeps the catalog visible and its unchanged photo URL during refresh after reactivation', async () => {
    const originalPhoto = 'https://images.example/material-cover.webp'
    const initialListing = { ...listing, photoUrls: [originalPhoto] }
    vi.mocked(fetchMaterialListings).mockResolvedValueOnce({ items: [initialListing], total: 1 })
    const view = render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} isActive />)
    expect(await screen.findByText('Cemento gris')).toBeInTheDocument()

    view.rerender(<MaterialsMarketplacePage onRequireLogin={vi.fn()} isActive={false} />)
    const refresh = deferred<{ items: Array<typeof listing>; total: number }>()
    vi.mocked(fetchMaterialListings).mockReturnValueOnce(refresh.promise)
    view.rerender(<MaterialsMarketplacePage onRequireLogin={vi.fn()} isActive />)

    expect(screen.getByText('Cemento gris')).toBeInTheDocument()
    expect(screen.queryByRole('main', { name: 'Cargando materiales' })).not.toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Actualizando materiales' })).toBeInTheDocument()
    await waitFor(() => expect(fetchMaterialListings).toHaveBeenCalledTimes(2))

    refresh.resolve({ items: [{ ...listing, photoUrls: ['https://images.example/new-signed-cover.webp'] }], total: 1 })
    await waitFor(() => expect(document.querySelector('.catalog-card img')).toHaveAttribute('src', originalPhoto))
  })

  it('fetches a numbered server page instead of appending more listings', async () => {
    vi.mocked(fetchMaterialListings).mockResolvedValueOnce({ items: [listing], total: 31 })
    const nextRequest = deferred<{ items: Array<typeof listing>; total: number }>()
    vi.mocked(fetchMaterialListings).mockReturnValueOnce(nextRequest.promise)
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Cemento gris')).toBeInTheDocument()

    expect(screen.getByRole('navigation', { name: 'Paginación del catálogo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cargar más anuncios' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Página 2' }))
    expect(screen.getByText('Cemento gris')).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Actualizando materiales' })).toBeInTheDocument()
    expect(fetchMaterialListings).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 15, pageSize: 15 }))

    const secondListing = { ...listing, id: 'material-2', slug: 'segundo', title: 'Segundo material' }
    nextRequest.resolve({ items: [secondListing], total: 31 })
    expect(await screen.findByText('Segundo material')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Página 2' })).toHaveAttribute('aria-current', 'page')

    vi.mocked(fetchMaterialListings).mockResolvedValueOnce({ items: [listing], total: 1 })
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar material' }), { target: { value: 'cemento' } })
    await waitFor(() => expect(fetchMaterialListings).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0, pageSize: 15 })))
    expect(await screen.findByText('Cemento gris')).toBeInTheDocument()
  })

  it('uses all public coordinates and filters cards to the visible map area', async () => {
    const secondListing = { ...listing, id: 'material-2', slug: 'madera', title: 'Madera', province: 'Santiago de Cuba', coordinates: { latitude: 20.02, longitude: -75.82 } }
    vi.mocked(fetchMaterialListings).mockResolvedValueOnce({ items: [listing], total: 2 })
    vi.mocked(fetchMaterialListingsForMap).mockResolvedValueOnce([listing, secondListing])
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)
    expect(await screen.findByText('Cemento gris')).toBeInTheDocument()
    const initialPath = window.location.pathname
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar mapa' }))
    expect(await screen.findByText('Mapa con 2 puntos')).toBeInTheDocument()
    expect(screen.getByTestId('map-selection')).toBeEmptyDOMElement()
    expect(document.querySelector('.catalog-card.is-map-selected')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar área visible' }))
    expect(screen.getByTestId('map-selection')).toBeEmptyDOMElement()
    expect(document.querySelector('.catalog-card.is-map-selected')).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Madera' })).toBeInTheDocument()
    expect(screen.queryByText('Cemento gris')).not.toBeInTheDocument()
    expect(screen.getByText('1 anuncio en el área visible')).toBeInTheDocument()
    expect(fetchMaterialListingsForMap).toHaveBeenCalledWith(expect.objectContaining({ province: undefined }))
    expect(window.location.pathname).toBe(initialPath)
  })

  it('selects a map cluster without outlining the matching material cards', async () => {
    const loadedCover = 'https://example.test/material-loaded-cover.webp'
    const mapCover = 'https://example.test/material-map-cover.webp'
    const listingWithLoadedCover = { ...listing, photoUrls: [loadedCover] }
    const listingWithMapCover = { ...listing, photoUrls: [mapCover] }
    const secondListing = { ...listing, id: 'material-2', slug: 'madera', title: 'Madera', province: 'Santiago de Cuba', coordinates: { latitude: 20.02, longitude: -75.82 } }
    vi.mocked(fetchMaterialListings).mockResolvedValueOnce({ items: [listingWithLoadedCover], total: 2 })
    vi.mocked(fetchMaterialListingsForMap).mockResolvedValueOnce([listingWithMapCover, secondListing])
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)
    await screen.findByText('Cemento gris')
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar mapa' }))
    await screen.findByText('Mapa con 2 puntos')
    const initialPath = window.location.pathname
    fireEvent.click(screen.getByRole('button', { name: 'Seleccionar grupo' }))
    expect(screen.getByTestId('map-selection')).toHaveTextContent('material-1,material-2')
    expect(screen.getByRole('heading', { name: 'Cemento gris' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Madera' })).toBeInTheDocument()
    expect(document.querySelector(`img[src="${loadedCover}"]`)).toBeInTheDocument()
    expect(document.querySelector(`img[src="${mapCover}"]`)).not.toBeInTheDocument()
    expect(document.querySelectorAll('.catalog-card.is-map-selected')).toHaveLength(0)
    expect(window.location.pathname).toBe(initialPath)
  })

  it('prioritizes the first two listing photos and defers the rest', async () => {
    const image = 'https://images.unsplash.com/photo-456?auto=format'
    vi.mocked(fetchMaterialListings).mockResolvedValueOnce({
      items: [0, 1, 2].map((index) => ({
        ...listing,
        id: `material-${index}`,
        slug: `material-${index}`,
        title: `Material ${index}`,
        photoUrls: [image],
      })),
      total: 3,
    })
    const { container } = render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)

    await screen.findByText('Material 0')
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

  it('shows the shared photo carousel when a material has multiple photos', async () => {
    vi.mocked(fetchMaterialListings).mockResolvedValueOnce({
      items: [{ ...listing, photoUrls: ['https://example.com/material-1.jpg', 'https://example.com/material-2.jpg'] }],
      total: 1,
    })
    render(<MaterialsMarketplacePage onRequireLogin={vi.fn()} />)

    expect(await screen.findByText('Cemento gris')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Foto anterior' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Foto siguiente' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Fotos de Cemento gris' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ver foto 2' })).toBeInTheDocument()
    expect(screen.getByText('12,00 US$')).toBeInTheDocument()
  })
})
