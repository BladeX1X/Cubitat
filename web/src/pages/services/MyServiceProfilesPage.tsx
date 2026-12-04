import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BriefcaseBusiness, MapPin, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import { deleteMyHomeServiceProvider, fetchMyHomeServiceProviders } from '../../modules/home-services/homeServiceRepository'
import { hasPendingServiceEdit } from '../../modules/home-services/serviceEditDraft'
import { HOME_SERVICE_CATEGORY_LABELS, type OwnedHomeServiceProvider } from '../../modules/home-services/types'
import { useSEO } from '../../shared/hooks/useSEO'
import { Button } from '../../shared/ui/button'
import { AccountLayout } from '../account/AccountLayout'
import { AccountListingsFrame, type AccountListingFilter } from '../account/AccountListingsFrame'
import { AccountListingDeleteDialog } from '../account/AccountListingDeleteDialog'
import { listMarketplaceDrafts, listMarketplaceEditDrafts, readOwnedMarketplaceSnapshot, removeMarketplaceDraft, removeMarketplaceEditDraftsForTarget, saveOwnedMarketplaceSnapshot, type MarketplaceDraft } from '../publish/marketplaceDraftStorage'

type MyServiceProfilesPageProps = {
  onCreate: () => void
  onEdit: (providerId: string) => void
  onNavigateAccount: () => void
  onNavigateFavorites: () => void
  onNavigateMyProperties: () => void
  onNavigateMyServices: () => void
  onNavigateMyMaterials?: () => void
  userId?: string
  onResumeDraft?: (draftId: string) => void
  onNavigateAgentDashboard?: () => void
  userRole?: string
}

type ServiceFilter = 'all' | 'draft' | OwnedHomeServiceProvider['status']

const STATUS_LABELS: Record<OwnedHomeServiceProvider['status'], string> = {
  pending_review: 'En revisión',
  published: 'Publicado',
  paused: 'Pausado por moderación',
  rejected: 'Requiere cambios',
}

const STATUS_STYLES: Record<OwnedHomeServiceProvider['status'], string> = {
  pending_review: 'bg-amber-50 text-amber-800',
  published: 'bg-emerald-50 text-emerald-800',
  paused: 'bg-neutral-100 text-neutral-700',
  rejected: 'bg-red-50 text-red-800',
}

const SERVICE_FILTERS: Array<{ id: ServiceFilter; label: string; tone: AccountListingFilter['tone'] }> = [
  { id: 'all', label: 'Todas', tone: 'neutral' },
  { id: 'pending_review', label: 'En revisión', tone: 'amber' },
  { id: 'published', label: 'Publicados', tone: 'green' },
  { id: 'rejected', label: 'Requieren cambios', tone: 'red' },
  { id: 'paused', label: 'Pausadas', tone: 'blue' },
  { id: 'draft', label: 'Borradores', tone: 'blue' },
]

function ServiceCard({ profile, onEdit, onDelete, hasLocalEdit }: { profile: OwnedHomeServiceProvider; onEdit: () => void; onDelete: () => void; hasLocalEdit: boolean }) {
  const cover = profile.galleryUrls[0]
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-md transition-shadow hover:shadow-lg">
      <div className="relative h-48 shrink-0 overflow-hidden bg-neutral-100">
        {cover ? <img src={cover} alt={profile.displayName} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" onError={(event) => { event.currentTarget.style.visibility = 'hidden' }} /> : (
          <div className="grid h-full place-items-center bg-emerald-50 text-emerald-800"><BriefcaseBusiness size={34} aria-hidden="true" /><span className="sr-only">Sin imagen</span></div>
        )}
        <span className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[profile.status]}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{STATUS_LABELS[profile.status]}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div><span className="inline-flex rounded bg-neutral-100 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-neutral-700">{HOME_SERVICE_CATEGORY_LABELS[profile.category]}</span><h2 className="mt-2 line-clamp-2 text-base font-bold leading-snug text-neutral-900">{profile.displayName}</h2></div>
        <p className="flex items-start gap-2 text-sm text-neutral-600"><MapPin size={16} className="mt-0.5 shrink-0 text-emerald-800" /><span>{profile.municipalities.length ? `${profile.municipalities.join(', ')} · ` : ''}{profile.province}</span></p>
        <p className="line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-neutral-600">{profile.description}</p>
        {hasLocalEdit && <p role="status" className="text-xs font-semibold text-amber-800">Cambios pendientes de enviar</p>}
        <div className="mt-auto grid grid-cols-2 gap-2 border-t border-neutral-100 pt-4"><Button variant="outline" className="min-h-11" onClick={onEdit}><Pencil size={16} className="mr-2" />{hasLocalEdit ? 'Continuar edición' : 'Editar'}</Button><Button variant="ghost" className="min-h-11 text-red-700 hover:bg-red-50" onClick={onDelete} aria-label={`Eliminar ${profile.displayName}`}><Trash2 size={16} className="mr-2" />Eliminar</Button></div>
      </div>
    </article>
  )
}

function ServiceDraftCard({ draft, onResume, onDelete }: { draft: MarketplaceDraft; onResume: () => void; onDelete: () => void }) {
  const value = draft.value as Record<string, unknown>
  const title = typeof value.displayName === 'string' && value.displayName ? value.displayName : 'Servicio sin título'
  const category = typeof value.category === 'string' ? value.category : ''
  const province = typeof value.province === 'string' && value.province ? value.province : 'Sin ubicación'
  const description = typeof value.description === 'string' ? value.description : ''
  return <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-md">
    <div className="relative grid h-48 shrink-0 place-items-center bg-neutral-100 text-emerald-800"><BriefcaseBusiness size={34} aria-hidden="true" /><span className="absolute left-3 top-3 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">Borrador (sin publicar)</span></div>
    <div className="flex flex-1 flex-col gap-3 p-5"><div>{category && <span className="inline-flex rounded bg-neutral-100 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-neutral-700">{category}</span>}<h2 className="mt-2 line-clamp-2 text-base font-bold leading-snug text-neutral-900">{title}</h2></div>
      <p className="flex items-center gap-2 text-sm text-neutral-600"><MapPin size={16} className="shrink-0 text-emerald-800" />{province}</p><p className="line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-neutral-600">{description || 'Completa los datos para publicar tu servicio.'}</p>
      <p className="mt-auto text-xs text-neutral-500">Guardado {new Date(draft.updatedAt).toLocaleDateString('es-MX')}</p><div className="flex gap-2 border-t border-neutral-100 pt-4"><Button className="min-h-11 flex-1" onClick={onResume}><Pencil size={15} className="mr-2" />Continuar</Button><Button variant="ghost" className="min-h-11 text-red-700" onClick={onDelete} aria-label={`Eliminar borrador ${title}`}><Trash2 size={16} /></Button></div>
    </div>
  </article>
}

export function MyServiceProfilesPage({ onCreate, onEdit, onNavigateAccount, onNavigateFavorites, onNavigateMyProperties, onNavigateMyServices, onNavigateMyMaterials, userId = '', onResumeDraft, onNavigateAgentDashboard, userRole }: MyServiceProfilesPageProps) {
  const [profileSnapshot, setProfileSnapshot] = useState<{ userId: string; profiles: OwnedHomeServiceProvider[] } | null>(null)
  const profiles = useMemo(() => profileSnapshot?.userId === userId ? profileSnapshot.profiles : [], [profileSnapshot, userId])
  const [profilesLoadedForUser, setProfilesLoadedForUser] = useState<string | null>(null)
  const profilesLoadedForUserRef = useRef<string | null>(null)
  const loadRequestRef = useRef(0)
  const loading = profilesLoadedForUser !== userId
  const [drafts, setDrafts] = useState<MarketplaceDraft[]>([])
  const [draftsLoadedForUser, setDraftsLoadedForUser] = useState<string | null>(userId ? null : '')
  const draftsLoading = Boolean(userId) && draftsLoadedForUser !== userId
  const [editDrafts, setEditDrafts] = useState<MarketplaceDraft[]>([])
  const [error, setError] = useState(false)
  const [statusFilter, setStatusFilter] = useState<ServiceFilter>('all')
  const [deleteTarget, setDeleteTarget] = useState<OwnedHomeServiceProvider | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null)

  useSEO({ title: 'Mis perfiles de servicios | Cubitat' })

  const load = useCallback(async () => {
    const requestId = ++loadRequestRef.current
    setError(false)
    const cachedProfilesPromise = userId
      ? readOwnedMarketplaceSnapshot<OwnedHomeServiceProvider>('service', userId).catch(() => null)
      : Promise.resolve(null)
    const remoteProfilesPromise = Promise.resolve().then(() => fetchMyHomeServiceProviders())
    void remoteProfilesPromise.catch(() => {})
    let cachedProfiles: OwnedHomeServiceProvider[] | null = null
    try {
      cachedProfiles = await cachedProfilesPromise
      if (requestId === loadRequestRef.current && cachedProfiles && profilesLoadedForUserRef.current !== userId) {
        setProfileSnapshot({ userId, profiles: cachedProfiles })
        profilesLoadedForUserRef.current = userId
        setProfilesLoadedForUser(userId)
      }
      const ownProfiles = await remoteProfilesPromise
      if (requestId !== loadRequestRef.current) return
      if (userId) void saveOwnedMarketplaceSnapshot('service', userId, ownProfiles).catch(() => {})
      setProfileSnapshot({ userId, profiles: ownProfiles })
      profilesLoadedForUserRef.current = userId
      setProfilesLoadedForUser(userId)
    } catch {
      if (requestId !== loadRequestRef.current) return
      setError(true)
    } finally {
      if (requestId === loadRequestRef.current && profilesLoadedForUserRef.current !== userId) {
        profilesLoadedForUserRef.current = userId
        setProfilesLoadedForUser(userId)
      }
    }
  }, [userId])

  useEffect(() => {
    void load()
    return () => { loadRequestRef.current += 1 }
  }, [load])
  useEffect(() => {
    if (!userId) {
      setDrafts([])
      setEditDrafts([])
      setDraftsLoadedForUser('')
      return
    }
    let active = true
    void Promise.all([listMarketplaceDrafts('service', userId), listMarketplaceEditDrafts('service', userId)])
      .then(([savedDrafts, savedEdits]) => { if (active) { setDrafts(savedDrafts); setEditDrafts(savedEdits) } })
      .catch(() => { if (active) { setDrafts([]); setEditDrafts([]) } })
      .finally(() => { if (active) setDraftsLoadedForUser(userId) })
    return () => { active = false }
  }, [userId])

  async function deleteDraft(id: string) {
    if (!window.confirm('¿Eliminar este borrador de servicio?')) return
    try { await removeMarketplaceDraft('service', userId, id); setDrafts(current => current.filter(draft => draft.id !== id)) }
    catch { window.alert('No se pudo eliminar el borrador. Inténtalo de nuevo.') }
  }

  async function confirmDeleteProfile() {
    if (!deleteTarget || deletingId) return
    const target = deleteTarget
    setDeletingId(target.id)
    setDeleteMessage(null)
    try {
      await deleteMyHomeServiceProvider(target.id, target.galleryReferences)
      await removeMarketplaceEditDraftsForTarget('service', userId, target.id).catch(() => {})
      setEditDrafts(current => current.filter(draft => draft.targetId !== target.id))
      loadRequestRef.current += 1
      const remaining = profiles.filter((profile) => profile.id !== target.id)
      setProfileSnapshot({ userId, profiles: remaining })
      if (userId) void saveOwnedMarketplaceSnapshot('service', userId, remaining).catch(() => {})
      setDeleteTarget(null)
      setDeleteMessage('La publicación fue eliminada.')
    } catch {
      setDeleteTarget(null)
      setDeleteMessage('No se pudo eliminar el servicio. Inténtalo de nuevo.')
    } finally {
      setDeletingId(null)
    }
  }

  const itemCount = profiles.length + drafts.length
  const filters = useMemo(() => SERVICE_FILTERS.map((filter) => ({ ...filter, count: filter.id === 'all' ? itemCount : filter.id === 'draft' ? drafts.length : profiles.filter((profile) => profile.status === filter.id).length })), [drafts.length, itemCount, profiles])
  const visibleProfiles = statusFilter === 'all' || statusFilter === 'draft' ? (statusFilter === 'draft' ? [] : profiles) : profiles.filter((profile) => profile.status === statusFilter)
  const visibleDrafts = statusFilter === 'all' || statusFilter === 'draft' ? drafts : []

  return <AccountLayout active="services" userRole={userRole} onNavigateAccount={onNavigateAccount} onNavigateFavorites={onNavigateFavorites} onNavigateMyProperties={onNavigateMyProperties} onNavigateMyServices={onNavigateMyServices} onNavigateMyMaterials={onNavigateMyMaterials} onNavigateAgentDashboard={onNavigateAgentDashboard}>
    <AccountListingsFrame eyebrow="Servicios" title="Mis servicios" description="Administra, edita y controla los perfiles de servicios que has publicado en la plataforma." itemCount={itemCount} itemLabel="perfil o borrador" itemLabelPlural="perfiles o borradores" loading={loading || (draftsLoading && profiles.length === 0)} loadingLabel="Cargando perfiles…" createLabel="Crear perfil" onCreate={onCreate} secondaryAction={<Button variant="ghost" className="min-h-10" onClick={() => void load()}><RefreshCw size={15} className="mr-2" />Actualizar</Button>} filters={filters} activeFilter={statusFilter} onFilterChange={(filter) => setStatusFilter(filter as ServiceFilter)} filterLabel="Filtrar servicios por estado">
      {deleteMessage && <p role="status" className={`mb-4 rounded-xl border p-3 text-sm ${deleteMessage.startsWith('No se pudo') ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{deleteMessage}</p>}
      {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">No se pudieron cargar tus perfiles.<button className="ml-2 inline-flex min-h-10 items-center gap-1 font-bold underline" onClick={() => void load()}><RefreshCw size={14} />Reintentar</button></div>}
      {loading || (draftsLoading && profiles.length === 0) ? <div role="status" className="flex min-h-48 items-center justify-center gap-2 text-sm text-neutral-500">Cargando perfiles…</div> : !error && itemCount === 0 ? <div className="rounded-xl border border-dashed border-neutral-200 px-6 py-12 text-center"><p className="font-semibold text-neutral-800">Todavía no tienes perfiles de servicios</p><p className="mt-1 text-sm text-neutral-500">Crea un perfil para que pase a revisión.</p><Button className="mt-4 min-h-11" onClick={onCreate}>Crear perfil</Button></div> : !error && visibleProfiles.length + visibleDrafts.length === 0 ? <div className="rounded-xl border border-dashed border-neutral-200 px-6 py-12 text-center text-sm text-neutral-600">No hay perfiles en este estado.</div> : <section aria-label="Tus perfiles" className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{visibleDrafts.map(draft => <ServiceDraftCard key={`draft:${draft.id}`} draft={draft} onResume={() => onResumeDraft?.(draft.id)} onDelete={() => void deleteDraft(draft.id)} />)}{visibleProfiles.map(profile => <ServiceCard key={profile.id} profile={profile} hasLocalEdit={editDrafts.some(draft => draft.targetId === profile.id && hasPendingServiceEdit(profile, draft))} onEdit={() => onEdit(profile.id)} onDelete={() => { setDeleteMessage(null); setDeleteTarget(profile) }} />)}</section>}
    </AccountListingsFrame>
    {deleteTarget && <AccountListingDeleteDialog listingTitle={deleteTarget.displayName} listingKind="servicio" deleting={deletingId === deleteTarget.id} onCancel={() => setDeleteTarget(null)} onConfirm={() => void confirmDeleteProfile()} />}
  </AccountLayout>
}
