import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MyServiceProfilesPage } from './MyServiceProfilesPage'
import { fetchMyHomeServiceProviders } from '../../modules/home-services/homeServiceRepository'

const draftMocks = vi.hoisted(() => ({
  listDrafts: vi.fn(async () => [] as Array<Record<string, unknown>>),
  listEditDrafts: vi.fn(async () => [] as Array<Record<string, unknown>>),
  removeEditDraftsForTarget: vi.fn(async () => {}),
}))
const snapshotMocks = vi.hoisted(() => ({
  readOwned: vi.fn(async () => null as Array<Record<string, unknown>> | null),
  saveOwned: vi.fn(async () => {}),
}))
const serviceDeleteMock = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('../../modules/home-services/homeServiceRepository', () => ({
  fetchMyHomeServiceProviders: vi.fn(),
  deleteMyHomeServiceProvider: serviceDeleteMock,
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

describe('MyServiceProfilesPage account navigation', () => {
  beforeEach(() => {
    draftMocks.listEditDrafts.mockReset()
    draftMocks.removeEditDraftsForTarget.mockReset()
    draftMocks.listDrafts.mockReset()
    snapshotMocks.readOwned.mockReset()
    snapshotMocks.saveOwned.mockReset()
    serviceDeleteMock.mockReset()
    draftMocks.listDrafts.mockResolvedValue([])
    draftMocks.listEditDrafts.mockResolvedValue([])
    draftMocks.removeEditDraftsForTarget.mockResolvedValue()
    snapshotMocks.readOwned.mockResolvedValue(null)
    snapshotMocks.saveOwned.mockResolvedValue()
    vi.mocked(fetchMyHomeServiceProviders).mockResolvedValue([])
  })

  it('shows a loading count instead of zero before service profiles arrive', async () => {
    let resolveProfiles: (profiles: Awaited<ReturnType<typeof fetchMyHomeServiceProviders>>) => void = () => {}
    let resolveDrafts: (drafts: Array<Record<string, unknown>>) => void = () => {}
    vi.mocked(fetchMyHomeServiceProviders).mockReturnValue(new Promise((resolve) => { resolveProfiles = resolve }))
    draftMocks.listDrafts.mockReturnValue(new Promise((resolve) => { resolveDrafts = resolve }))

    render(<MyServiceProfilesPage onCreate={vi.fn()} onEdit={vi.fn()} onNavigateAccount={vi.fn()} onNavigateFavorites={vi.fn()} onNavigateMyProperties={vi.fn()} onNavigateMyServices={vi.fn()} userId="owner" />)

    expect(within(screen.getByRole('region', { name: 'Mis servicios' })).getByText('Cargando perfiles…', { selector: 'span' })).toBeInTheDocument()
    expect(screen.queryByText('0 perfiles o borradores')).not.toBeInTheDocument()

    resolveProfiles([])
    expect(await screen.findByText('Cargando perfiles…', { selector: 'span' })).toBeInTheDocument()
    expect(screen.queryByText('Todavía no tienes perfiles de servicios')).not.toBeInTheDocument()

    resolveDrafts([])
    await screen.findByText('Todavía no tienes perfiles de servicios')
    expect(screen.getByRole('region', { name: 'Mis servicios' })).toHaveTextContent(/0 perfiles o borradores/)
  })

  it('shows the owner snapshot immediately without a refresh banner or waiting for drafts', async () => {
    const cachedProfile = {
      id: 'cached-service', slug: 'cached-service', displayName: 'Plomería guardada',
      category: 'plomeria' as const, description: 'Servicio guardado localmente', province: 'La Habana',
      municipalities: ['Plaza'], coordinates: null, phone: null, whatsapp: null,
      galleryUrls: [], galleryReferences: [], updatedAt: '2026-12-01T12:00:00.000Z', status: 'published' as const,
    }
    snapshotMocks.readOwned.mockResolvedValue([cachedProfile])
    draftMocks.listDrafts.mockReturnValue(new Promise(() => {}))
    draftMocks.listEditDrafts.mockReturnValue(new Promise(() => {}))
    vi.mocked(fetchMyHomeServiceProviders).mockReturnValue(new Promise(() => {}))

    render(<MyServiceProfilesPage onCreate={vi.fn()} onEdit={vi.fn()} onNavigateAccount={vi.fn()} onNavigateFavorites={vi.fn()} onNavigateMyProperties={vi.fn()} onNavigateMyServices={vi.fn()} userId="owner" />)

    expect(await screen.findByRole('heading', { name: 'Plomería guardada' })).toBeInTheDocument()
    expect(screen.queryByText('Cargando perfiles…')).not.toBeInTheDocument()
    expect(screen.queryByText(/Mostrando tus datos guardados/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/cargando perfiles/i)).not.toBeInTheDocument()
  })

  it('keeps the agent dashboard in the account sidebar', async () => {
    const onEdit = vi.fn()
    render(
      <MyServiceProfilesPage
        onCreate={vi.fn()}
        onEdit={onEdit}
        onNavigateAccount={vi.fn()}
        onNavigateFavorites={vi.fn()}
        onNavigateMyProperties={vi.fn()}
        onNavigateMyServices={vi.fn()}
        onNavigateAgentDashboard={vi.fn()}
        userRole="agent"
      />,
    )

    await screen.findByText('Todavía no tienes perfiles de servicios')
    expect(within(screen.getByRole('navigation', { name: 'Navegacion de cuenta' }))
      .getByRole('button', { name: 'Panel de Agente' })).toBeInTheDocument()
  })

  it('presents service profiles in the shared publications layout and filters by status', async () => {
    const onEdit = vi.fn()
    vi.mocked(fetchMyHomeServiceProviders).mockResolvedValue([
      {
        id: 'published-service', slug: 'published-service', displayName: 'Plomería en La Habana',
        category: 'plomeria', description: 'Reparación de tuberías', province: 'La Habana',
        municipalities: ['Plaza'], coordinates: null, phone: null, whatsapp: null,
        galleryUrls: [], galleryReferences: [], updatedAt: '2026-11-27T12:00:00.000Z', status: 'published',
      },
      {
        id: 'pending-service', slug: 'pending-service', displayName: 'Electricidad en Matanzas',
        category: 'electricidad', description: 'Instalaciones eléctricas', province: 'Matanzas',
        municipalities: ['Matanzas'], coordinates: null, phone: null, whatsapp: null,
        galleryUrls: [], galleryReferences: [], updatedAt: '2026-11-27T12:00:00.000Z', status: 'pending_review',
      },
    ])

    render(
      <MyServiceProfilesPage
        onCreate={vi.fn()}
        onEdit={onEdit}
        onNavigateAccount={vi.fn()}
        onNavigateFavorites={vi.fn()}
        onNavigateMyProperties={vi.fn()}
        onNavigateMyServices={vi.fn()}
      />,
    )

    expect(await screen.findByRole('heading', { name: 'Mis servicios' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Mis servicios' })).toHaveTextContent('2 perfiles')
    expect(screen.getByRole('button', { name: 'Crear perfil' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Filtrar servicios por estado' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Publicados 1' }))
    expect(screen.getByText('Plomería en La Habana')).toBeInTheDocument()
    expect(screen.queryByText('Electricidad en Matanzas')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(onEdit).toHaveBeenCalledWith('published-service')
  })

  it('confirms before deleting a service profile and removes it from the saved list', async () => {
    const profile = {
      id: 'published-service', slug: 'published-service', displayName: 'Plomería en La Habana',
      category: 'plomeria' as const, description: 'Reparación de tuberías', province: 'La Habana',
      municipalities: ['Plaza'], coordinates: null, phone: null, whatsapp: null,
      galleryUrls: [], galleryReferences: [], updatedAt: '2026-11-27T12:00:00.000Z', status: 'published' as const,
    }
    vi.mocked(fetchMyHomeServiceProviders).mockResolvedValue([profile])

    render(<MyServiceProfilesPage onCreate={vi.fn()} onEdit={vi.fn()} onNavigateAccount={vi.fn()} onNavigateFavorites={vi.fn()} onNavigateMyProperties={vi.fn()} onNavigateMyServices={vi.fn()} userId="owner" />)

    await screen.findByRole('heading', { name: profile.displayName })
    fireEvent.click(screen.getByRole('button', { name: `Eliminar ${profile.displayName}` }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent(profile.displayName)
    const confirm = screen.getByRole('button', { name: 'Confirmar eliminación' })
    expect(confirm).toBeDisabled()
    expect(serviceDeleteMock).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Entiendo que esta acción no se puede deshacer.' }))
    fireEvent.click(confirm)

    await screen.findByText('La publicación fue eliminada.')
    expect(serviceDeleteMock).toHaveBeenCalledWith(profile.id, profile.galleryReferences)
    expect(draftMocks.removeEditDraftsForTarget).toHaveBeenCalledWith('service', 'owner', profile.id)
    expect(screen.queryByRole('heading', { name: profile.displayName })).not.toBeInTheDocument()
  })

  it('cancels service deletion without changing the profile', async () => {
    const profile = {
      id: 'published-service', slug: 'published-service', displayName: 'Plomería en La Habana',
      category: 'plomeria' as const, description: 'Reparación de tuberías', province: 'La Habana',
      municipalities: ['Plaza'], coordinates: null, phone: null, whatsapp: null,
      galleryUrls: [], galleryReferences: [], updatedAt: '2026-11-27T12:00:00.000Z', status: 'published' as const,
    }
    vi.mocked(fetchMyHomeServiceProviders).mockResolvedValue([profile])

    render(<MyServiceProfilesPage onCreate={vi.fn()} onEdit={vi.fn()} onNavigateAccount={vi.fn()} onNavigateFavorites={vi.fn()} onNavigateMyProperties={vi.fn()} onNavigateMyServices={vi.fn()} userId="owner" />)
    await screen.findByRole('heading', { name: profile.displayName })
    fireEvent.click(screen.getByRole('button', { name: `Eliminar ${profile.displayName}` }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(serviceDeleteMock).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: profile.displayName })).toBeInTheDocument()
  })

  it('does not mark an autosaved edit as pending when it matches the server profile', async () => {
    const profile = {
      id: 'pending-service', slug: 'plomeria-plaza', displayName: 'Plomería en Plaza',
      category: 'plomeria' as const, description: 'Reparación de tuberías', province: 'La Habana',
      municipalities: ['Plaza de la Revolución'], coordinates: null, phone: null, whatsapp: null,
      galleryUrls: [], galleryReferences: ['owner/service/photo.webp'],
      updatedAt: '2026-12-01T10:00:00Z', status: 'pending_review' as const,
    }
    vi.mocked(fetchMyHomeServiceProviders).mockResolvedValue([profile])
    draftMocks.listEditDrafts.mockResolvedValue([{
      id: `edit:${profile.id}`, kind: 'service', userId: 'owner', targetId: profile.id,
      updatedAt: '2026-12-01T10:01:00Z', photos: [], submitWhenOnline: false,
      value: {
        displayName: profile.displayName, category: profile.category, description: profile.description,
        province: profile.province, municipality: 'Plaza de la Revolución', municipalities: '',
        coordinates: null, phone: '', whatsapp: '', galleryReferences: profile.galleryReferences,
        galleryUrls: ['https://example.test/expired-signed-url'], step: 4,
      },
    }])

    render(<MyServiceProfilesPage onCreate={vi.fn()} onEdit={vi.fn()} onNavigateAccount={vi.fn()} onNavigateFavorites={vi.fn()} onNavigateMyProperties={vi.fn()} onNavigateMyServices={vi.fn()} userId="owner" />)

    expect(await screen.findByRole('heading', { name: profile.displayName })).toBeInTheDocument()
    expect(screen.queryByText('Cambios pendientes de enviar')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument()
  })

  it('shows a pending edit badge when a saved service draft differs from the server profile', async () => {
    const profile = {
      id: 'pending-service', slug: 'plomeria-plaza', displayName: 'Plomería en Plaza',
      category: 'plomeria' as const, description: 'Reparación de tuberías', province: 'La Habana',
      municipalities: ['Plaza de la Revolución'], coordinates: null, phone: null, whatsapp: null,
      galleryUrls: [], galleryReferences: [],
      updatedAt: '2026-12-01T10:00:00Z', status: 'pending_review' as const,
    }
    vi.mocked(fetchMyHomeServiceProviders).mockResolvedValue([profile])
    draftMocks.listEditDrafts.mockResolvedValue([{
      id: `edit:${profile.id}`, kind: 'service', userId: 'owner', targetId: profile.id,
      updatedAt: '2026-12-01T10:01:00Z', photos: [], submitWhenOnline: false,
      value: { displayName: profile.displayName, category: profile.category, description: 'Cambió la descripción' },
    }])

    render(<MyServiceProfilesPage onCreate={vi.fn()} onEdit={vi.fn()} onNavigateAccount={vi.fn()} onNavigateFavorites={vi.fn()} onNavigateMyProperties={vi.fn()} onNavigateMyServices={vi.fn()} userId="owner" />)

    expect(await screen.findByRole('heading', { name: profile.displayName })).toBeInTheDocument()
    expect(screen.getByText('Cambios pendientes de enviar')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continuar edición' })).toBeInTheDocument()
  })
})
