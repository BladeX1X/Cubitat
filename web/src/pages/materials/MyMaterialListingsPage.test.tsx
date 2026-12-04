import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MyMaterialListingsPage } from './MyMaterialListingsPage'
import { fetchMyMaterialListings } from '../../modules/materials/materialRepository'

const draftMocks = vi.hoisted(() => ({
  listDrafts: vi.fn(async () => [] as Array<Record<string, unknown>>),
  listEditDrafts: vi.fn(async () => [] as Array<Record<string, unknown>>),
  removeEditDraftsForTarget: vi.fn(async () => {}),
}))
const snapshotMocks = vi.hoisted(() => ({
  readOwned: vi.fn(async () => null as Array<Record<string, unknown>> | null),
  saveOwned: vi.fn(async () => {}),
}))
const materialDeleteMock = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('../../modules/materials/materialRepository', () => ({
  fetchMyMaterialListings: vi.fn(),
  deleteMyMaterialListing: materialDeleteMock,
}))
vi.mock('../publish/marketplaceDraftStorage', () => ({
  listMarketplaceDrafts: draftMocks.listDrafts,
  listMarketplaceEditDrafts: draftMocks.listEditDrafts,
  removeMarketplaceEditDraftsForTarget: draftMocks.removeEditDraftsForTarget,
  readOwnedMarketplaceSnapshot: snapshotMocks.readOwned,
  saveOwnedMarketplaceSnapshot: snapshotMocks.saveOwned,
  removeMarketplaceDraft: vi.fn(async () => {}),
}))
vi.mock('../../shared/config/features', () => ({ PHASE_TWO_ENABLED: true }))

describe('MyMaterialListingsPage account navigation', () => {
  beforeEach(() => {
    draftMocks.listEditDrafts.mockReset()
    draftMocks.removeEditDraftsForTarget.mockReset()
    draftMocks.listDrafts.mockReset()
    snapshotMocks.readOwned.mockReset()
    snapshotMocks.saveOwned.mockReset()
    draftMocks.listDrafts.mockResolvedValue([])
    draftMocks.listEditDrafts.mockResolvedValue([])
    draftMocks.removeEditDraftsForTarget.mockResolvedValue()
    snapshotMocks.readOwned.mockResolvedValue(null)
    snapshotMocks.saveOwned.mockResolvedValue()
    vi.mocked(fetchMyMaterialListings).mockResolvedValue([])
  })

  it('shows a loading count instead of zero before material listings arrive', async () => {
    let resolveListings: (listings: Awaited<ReturnType<typeof fetchMyMaterialListings>>) => void = () => {}
    let resolveDrafts: (drafts: Array<Record<string, unknown>>) => void = () => {}
    vi.mocked(fetchMyMaterialListings).mockReturnValue(new Promise((resolve) => { resolveListings = resolve }))
    draftMocks.listDrafts.mockReturnValue(new Promise((resolve) => { resolveDrafts = resolve }))

    render(<MyMaterialListingsPage onCreate={vi.fn()} onEdit={vi.fn()} onNavigateAccount={vi.fn()} onNavigateFavorites={vi.fn()} onNavigateMyProperties={vi.fn()} onNavigateMyMaterials={vi.fn()} userId="owner" />)

    expect(within(screen.getByRole('region', { name: 'Mis materiales' })).getByText('Cargando anuncios…', { selector: 'span' })).toBeInTheDocument()
    expect(screen.queryByText('0 anuncios o borradores')).not.toBeInTheDocument()

    resolveListings([])
    expect(await screen.findByText('Cargando anuncios…', { selector: 'span' })).toBeInTheDocument()
    expect(screen.queryByText('Todavía no has publicado materiales')).not.toBeInTheDocument()

    resolveDrafts([])
    await screen.findByText('Todavía no has publicado materiales')
    expect(screen.getByRole('region', { name: 'Mis materiales' })).toHaveTextContent(/0 anuncios o borradores/)
  })

  it('shows the owner snapshot immediately without a refresh banner or waiting for drafts', async () => {
    const cachedListing = {
      id: 'cached-material', slug: 'cached-material', title: 'Cemento guardado', category: 'cemento' as const,
      description: 'Anuncio guardado localmente', price: 12.5, currency: 'USD' as const, province: 'La Habana',
      municipality: 'Plaza', coordinates: null, availability: 'available' as const, phone: null, whatsapp: null,
      photoUrls: [], photoPaths: [], updatedAt: '2026-12-01T12:00:00.000Z', status: 'published' as const,
    }
    snapshotMocks.readOwned.mockResolvedValue([cachedListing])
    draftMocks.listDrafts.mockReturnValue(new Promise(() => {}))
    draftMocks.listEditDrafts.mockReturnValue(new Promise(() => {}))
    vi.mocked(fetchMyMaterialListings).mockReturnValue(new Promise(() => {}))

    render(<MyMaterialListingsPage onCreate={vi.fn()} onEdit={vi.fn()} onNavigateAccount={vi.fn()} onNavigateFavorites={vi.fn()} onNavigateMyProperties={vi.fn()} onNavigateMyMaterials={vi.fn()} userId="owner" />)

    expect(await screen.findByRole('heading', { name: 'Cemento guardado' })).toBeInTheDocument()
    expect(screen.queryByText('Cargando anuncios…')).not.toBeInTheDocument()
    expect(screen.queryByText(/Mostrando tus datos guardados/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/cargando anuncios/i)).not.toBeInTheDocument()
  })

  it('keeps the agent dashboard in the account sidebar', async () => {
    render(
      <MyMaterialListingsPage
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onNavigateAccount={vi.fn()}
        onNavigateFavorites={vi.fn()}
        onNavigateMyProperties={vi.fn()}
        onNavigateMyMaterials={vi.fn()}
        onNavigateAgentDashboard={vi.fn()}
        userRole="agent"
      />,
    )

    await screen.findByText('Todavía no has publicado materiales')
    expect(within(screen.getByRole('navigation', { name: 'Navegacion de cuenta' }))
      .getByRole('button', { name: 'Panel de Agente' })).toBeInTheDocument()
  })

  it('presents materials in the shared publications layout and filters by status', async () => {
    vi.mocked(fetchMyMaterialListings).mockResolvedValue([
      {
        id: 'published-material', slug: 'published-material', title: 'Cemento gris',
        category: 'cemento', description: 'Sacos disponibles', price: 12.5, currency: 'USD',
        province: 'La Habana', municipality: 'Plaza', coordinates: null, availability: 'available', phone: null,
        whatsapp: null, photoUrls: ['https://example.test/private-cover?token=temporary'],
        photoPaths: ['11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.webp'], updatedAt: '2026-11-27T12:00:00.000Z',
        status: 'published',
      },
      {
        id: 'pending-material', slug: 'pending-material', title: 'Varilla corrugada',
        category: 'acero', description: 'Largo comercial', price: 100, currency: 'USD',
        province: 'Matanzas', municipality: 'Matanzas', coordinates: null, availability: 'limited', phone: null,
        whatsapp: null, photoUrls: [], photoPaths: [], updatedAt: '2026-11-27T12:00:00.000Z',
        status: 'pending_review',
      },
    ])

    render(
      <MyMaterialListingsPage
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onNavigateAccount={vi.fn()}
        onNavigateFavorites={vi.fn()}
        onNavigateMyProperties={vi.fn()}
        onNavigateMyMaterials={vi.fn()}
      />,
    )

    expect(await screen.findByRole('heading', { name: 'Mis materiales' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Mis materiales' })).toHaveTextContent('2 anuncios')
    expect(screen.getByRole('button', { name: 'Anunciar material' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Filtrar materiales por estado' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Cemento gris' })).toHaveAttribute('src', 'https://example.test/private-cover?token=temporary')

    fireEvent.click(screen.getByRole('button', { name: 'Publicados 1' }))
    expect(screen.getByText('Cemento gris')).toBeInTheDocument()
    expect(screen.queryByText('Varilla corrugada')).not.toBeInTheDocument()
  })

  it('confirms before deleting a material listing and removes it from the saved list', async () => {
    const listing = {
      id: 'published-material', slug: 'cemento', title: 'Cemento gris', category: 'cemento' as const,
      description: 'Sacos disponibles', price: 12.5, currency: 'USD' as const, province: 'La Habana',
      municipality: 'Plaza', coordinates: null, availability: 'available' as const, phone: null, whatsapp: null,
      photoUrls: [], photoPaths: ['11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.webp'],
      updatedAt: '2026-11-27T12:00:00.000Z', status: 'published' as const,
    }
    vi.mocked(fetchMyMaterialListings).mockResolvedValue([listing])

    render(<MyMaterialListingsPage onCreate={vi.fn()} onEdit={vi.fn()} onNavigateAccount={vi.fn()} onNavigateFavorites={vi.fn()} onNavigateMyProperties={vi.fn()} onNavigateMyMaterials={vi.fn()} userId="owner" />)

    await screen.findByRole('heading', { name: listing.title })
    fireEvent.click(screen.getByRole('button', { name: `Eliminar ${listing.title}` }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent(listing.title)
    const confirm = screen.getByRole('button', { name: 'Confirmar eliminación' })
    expect(confirm).toBeDisabled()
    expect(materialDeleteMock).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Entiendo que esta acción no se puede deshacer.' }))
    fireEvent.click(confirm)

    await screen.findByText('El anuncio fue eliminado.')
    expect(materialDeleteMock).toHaveBeenCalledWith(listing.id, listing.photoPaths)
    expect(draftMocks.removeEditDraftsForTarget).toHaveBeenCalledWith('material', 'owner', listing.id)
    expect(screen.queryByRole('heading', { name: listing.title })).not.toBeInTheDocument()
  })

  it('keeps the material listing when the server rejects deletion', async () => {
    const listing = {
      id: 'published-material', slug: 'cemento', title: 'Cemento gris', category: 'cemento' as const,
      description: 'Sacos disponibles', price: 12.5, currency: 'USD' as const, province: 'La Habana',
      municipality: 'Plaza', coordinates: null, availability: 'available' as const, phone: null, whatsapp: null,
      photoUrls: [], photoPaths: [], updatedAt: '2026-11-27T12:00:00.000Z', status: 'published' as const,
    }
    vi.mocked(fetchMyMaterialListings).mockResolvedValue([listing])
    materialDeleteMock.mockRejectedValueOnce(new Error('MATERIAL_LISTING_DELETE_FAILED'))

    render(<MyMaterialListingsPage onCreate={vi.fn()} onEdit={vi.fn()} onNavigateAccount={vi.fn()} onNavigateFavorites={vi.fn()} onNavigateMyProperties={vi.fn()} onNavigateMyMaterials={vi.fn()} userId="owner" />)
    await screen.findByRole('heading', { name: listing.title })
    fireEvent.click(screen.getByRole('button', { name: `Eliminar ${listing.title}` }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Entiendo que esta acción no se puede deshacer.' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar eliminación' }))

    expect(await screen.findByText('No se pudo eliminar el anuncio. Inténtalo de nuevo.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: listing.title })).toBeInTheDocument()
  })

  it('does not show a pending badge for an autosave that matches the server listing', async () => {
    const listing = {
      id: 'pending-material', slug: 'cemento', title: 'Cemento gris', category: 'cemento' as const,
      description: 'Sacos disponibles', price: 12.5, currency: 'USD' as const, province: 'La Habana',
      municipality: 'Plaza', coordinates: null, availability: 'available' as const, phone: null,
      whatsapp: null, photoUrls: [], photoPaths: ['owner/material/cover.webp'], updatedAt: '2026-12-01T10:00:00Z',
      status: 'pending_review' as const,
    }
    vi.mocked(fetchMyMaterialListings).mockResolvedValue([listing])
    draftMocks.listEditDrafts.mockResolvedValue([{
      id: `edit:${listing.id}`, kind: 'material', userId: 'owner', targetId: listing.id,
      updatedAt: '2026-12-01T10:01:00Z', photos: [], submitWhenOnline: false,
      value: { title: listing.title, category: listing.category, description: listing.description,
        province: listing.province, municipality: listing.municipality, coordinates: listing.coordinates,
        price: String(listing.price), currency: listing.currency, availability: listing.availability,
        phone: '', whatsapp: '', photoPaths: listing.photoPaths, step: 4 },
    }])

    render(<MyMaterialListingsPage onCreate={vi.fn()} onEdit={vi.fn()} onNavigateAccount={vi.fn()} onNavigateFavorites={vi.fn()} onNavigateMyProperties={vi.fn()} onNavigateMyMaterials={vi.fn()} userId="owner" />)

    expect(await screen.findByRole('heading', { name: listing.title })).toBeInTheDocument()
    expect(screen.queryByText('Cambios pendientes de enviar')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument()
  })
})
