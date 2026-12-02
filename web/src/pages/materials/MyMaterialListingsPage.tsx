import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Boxes, Loader2, MapPin, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import { Button } from '../../shared/ui/button'
import { fetchMyMaterialListings } from '../../modules/materials/materialRepository'
import { hasPendingMaterialEdit } from '../../modules/materials/materialEditDraft'
import { MATERIAL_CATEGORY_LABELS, type OwnedMaterialListing } from '../../modules/materials/types'
import { useSEO } from '../../shared/hooks/useSEO'
import { AccountLayout } from '../account/AccountLayout'
import { AccountListingsFrame, type AccountListingFilter } from '../account/AccountListingsFrame'
import { listMarketplaceDrafts, listMarketplaceEditDrafts, readOwnedMarketplaceSnapshot, removeMarketplaceDraft, saveOwnedMarketplaceSnapshot, type MarketplaceDraft } from '../publish/marketplaceDraftStorage'

type MyMaterialListingsPageProps = {
  onCreate: () => void
  onEdit: (listingId: string) => void
  onNavigateAccount: () => void
  onNavigateFavorites: () => void
  onNavigateMyProperties: () => void
  onNavigateMyServices?: () => void
  onNavigateMyMaterials: () => void
  userId?: string
  onResumeDraft?: (draftId: string) => void
  onNavigateAgentDashboard?: () => void
  userRole?: string
}

type MaterialFilter = 'all' | 'draft' | OwnedMaterialListing['status']

const STATUS_LABELS: Record<OwnedMaterialListing['status'], string> = {
  pending_review: 'En revisión',
  published: 'Publicado',
  paused: 'Pausado',
  rejected: 'Rechazado',
  archived: 'Archivado',
}

const STATUS_STYLES: Record<OwnedMaterialListing['status'], string> = {
  pending_review: 'bg-amber-50 text-amber-800',
  published: 'bg-emerald-50 text-emerald-800',
  paused: 'bg-neutral-100 text-neutral-700',
  rejected: 'bg-red-50 text-red-800',
  archived: 'bg-neutral-100 text-neutral-600',
}

const MATERIAL_FILTERS: Array<{ id: MaterialFilter; label: string; tone: AccountListingFilter['tone'] }> = [
  { id: 'all', label: 'Todos', tone: 'neutral' },
  { id: 'pending_review', label: 'En revisión', tone: 'amber' },
  { id: 'published', label: 'Publicados', tone: 'green' },
  { id: 'rejected', label: 'Rechazados', tone: 'red' },
  { id: 'paused', label: 'Pausados', tone: 'blue' },
  { id: 'archived', label: 'Archivados', tone: 'neutral' },
  { id: 'draft', label: 'Borradores', tone: 'blue' },
]

function formatMaterialPrice(listing: OwnedMaterialListing): string {
  if (listing.price == null) return 'Precio no indicado'
  if (listing.currency === 'MIXED') return 'Precio en varias monedas'
  return `${listing.currency} ${listing.price.toLocaleString('es-MX', { maximumFractionDigits: 2 })}`
}

function availabilityLabel(availability: OwnedMaterialListing['availability']): string {
  if (availability === 'limited') return 'Disponibilidad limitada'
  if (availability === 'out_of_stock') return 'Agotado'
  if (availability === 'made_to_order') return 'Por encargo'
  return 'Disponible según anunciante'
}

function MaterialCard({ listing, onEdit, hasLocalEdit }: { listing: OwnedMaterialListing; onEdit: () => void; hasLocalEdit: boolean }) {
  const cover = listing.photoUrls[0]
  return <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-md transition-shadow hover:shadow-lg">
    <div className="relative h-48 shrink-0 overflow-hidden bg-neutral-100">
      {cover ? <img src={cover} alt={listing.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" onError={(event) => { event.currentTarget.style.visibility = 'hidden' }} /> : <div className="grid h-full place-items-center bg-emerald-50 text-emerald-800"><Boxes size={34} aria-hidden="true" /><span className="sr-only">Sin imagen</span></div>}
      <span className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[listing.status]}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{STATUS_LABELS[listing.status]}</span>
    </div>
    <div className="flex flex-1 flex-col gap-3 p-5"><div><span className="inline-flex rounded bg-neutral-100 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-neutral-700">{MATERIAL_CATEGORY_LABELS[listing.category]}</span><h2 className="mt-2 line-clamp-2 text-base font-bold leading-snug text-neutral-900">{listing.title}</h2></div>
      <p className="flex items-start gap-2 text-sm text-neutral-600"><MapPin size={16} className="mt-0.5 shrink-0 text-emerald-800" />{listing.province}</p><div><p className="font-bold text-emerald-800">{formatMaterialPrice(listing)}</p><p className="mt-1 text-xs text-neutral-500">{availabilityLabel(listing.availability)}</p></div>
      <p className="line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-neutral-600">{listing.description}</p>{hasLocalEdit && <p role="status" className="text-xs font-semibold text-amber-800">Cambios pendientes de enviar</p>}
      <div className="mt-auto border-t border-neutral-100 pt-4"><Button variant="outline" className="min-h-11 w-full" disabled={listing.status === 'archived' && !hasLocalEdit} onClick={onEdit}><Pencil size={16} className="mr-2" />{hasLocalEdit ? 'Continuar edición' : 'Editar'}</Button></div>
    </div>
  </article>
}

function MaterialDraftCard({ draft, onResume, onDelete }: { draft: MarketplaceDraft; onResume: () => void; onDelete: () => void }) {
  const value = draft.value as Record<string, unknown>
  const title = typeof value.title === 'string' && value.title ? value.title : 'Material sin título'
  const category = typeof value.category === 'string' ? value.category : ''
  const province = typeof value.province === 'string' && value.province ? value.province : 'Sin ubicación'
  const description = typeof value.description === 'string' ? value.description : ''
  const currency = typeof value.currency === 'string' ? value.currency : ''
  const price = typeof value.price === 'number' || typeof value.price === 'string' ? String(value.price) : ''
  return <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-md">
    <div className="relative grid h-48 shrink-0 place-items-center bg-neutral-100 text-emerald-800"><Boxes size={34} aria-hidden="true" /><span className="absolute left-3 top-3 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">Borrador (sin publicar)</span></div>
    <div className="flex flex-1 flex-col gap-3 p-5"><div>{category && <span className="inline-flex rounded bg-neutral-100 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-neutral-700">{category}</span>}<h2 className="mt-2 line-clamp-2 text-base font-bold leading-snug text-neutral-900">{title}</h2></div>
      <p className="flex items-center gap-2 text-sm text-neutral-600"><MapPin size={16} className="shrink-0 text-emerald-800" />{province}</p><p className="font-bold text-emerald-800">{price ? `${currency} ${price}` : 'Precio no indicado'}</p><p className="line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-neutral-600">{description || 'Completa los datos para publicar tu material.'}</p>
      <p className="mt-auto text-xs text-neutral-500">Guardado {new Date(draft.updatedAt).toLocaleDateString('es-MX')}</p><div className="flex gap-2 border-t border-neutral-100 pt-4"><Button className="min-h-11 flex-1" onClick={onResume}><Pencil size={15} className="mr-2" />Continuar</Button><Button variant="ghost" className="min-h-11 text-red-700" onClick={onDelete} aria-label={`Eliminar borrador ${title}`}><Trash2 size={16} /></Button></div>
    </div>
  </article>
}

export function MyMaterialListingsPage({ onCreate, onEdit, onNavigateAccount, onNavigateFavorites, onNavigateMyProperties, onNavigateMyServices, onNavigateMyMaterials, userId = '', onResumeDraft, onNavigateAgentDashboard, userRole }: MyMaterialListingsPageProps) {
  const [listingSnapshot, setListingSnapshot] = useState<{ userId: string; listings: OwnedMaterialListing[] } | null>(null)
  const listings = useMemo(() => listingSnapshot?.userId === userId ? listingSnapshot.listings : [], [listingSnapshot, userId])
  const [listingsLoadedForUser, setListingsLoadedForUser] = useState<string | null>(null)
  const listingsLoadedForUserRef = useRef<string | null>(null)
  const loadRequestRef = useRef(0)
  const loading = listingsLoadedForUser !== userId
  const [drafts, setDrafts] = useState<MarketplaceDraft[]>([])
  const [draftsLoadedForUser, setDraftsLoadedForUser] = useState<string | null>(userId ? null : '')
  const draftsLoading = Boolean(userId) && draftsLoadedForUser !== userId
  const [editDrafts, setEditDrafts] = useState<MarketplaceDraft[]>([])
  const [error, setError] = useState(false)
  const [snapshotStatus, setSnapshotStatus] = useState<'none' | 'refreshing' | 'offline'>('none')
  const [statusFilter, setStatusFilter] = useState<MaterialFilter>('all')

  useSEO({ title: 'Mis anuncios de materiales | Cubitat' })

  const load = useCallback(async () => {
    const requestId = ++loadRequestRef.current
    setError(false)
    const hasCurrentSnapshot = listingsLoadedForUserRef.current === userId
    if (hasCurrentSnapshot) setSnapshotStatus('refreshing')
    const cachedListingsPromise = userId
      ? readOwnedMarketplaceSnapshot<OwnedMaterialListing>('material', userId).catch(() => null)
      : Promise.resolve(null)
    const remoteListingsPromise = Promise.resolve().then(() => fetchMyMaterialListings())
    void remoteListingsPromise.catch(() => {})
    let cachedListings: OwnedMaterialListing[] | null = null
    try {
      cachedListings = await cachedListingsPromise
      if (requestId === loadRequestRef.current && cachedListings && listingsLoadedForUserRef.current !== userId) {
        setListingSnapshot({ userId, listings: cachedListings })
        listingsLoadedForUserRef.current = userId
        setListingsLoadedForUser(userId)
        setSnapshotStatus('refreshing')
      }
      const ownListings = await remoteListingsPromise
      if (requestId !== loadRequestRef.current) return
      if (userId) void saveOwnedMarketplaceSnapshot('material', userId, ownListings.map((listing) => ({ ...listing, photoUrls: [] }))).catch(() => {})
      setListingSnapshot({ userId, listings: ownListings })
      listingsLoadedForUserRef.current = userId
      setListingsLoadedForUser(userId)
      setSnapshotStatus('none')
    } catch {
      if (requestId !== loadRequestRef.current) return
      if (cachedListings && listingsLoadedForUserRef.current === userId) {
        setSnapshotStatus('offline')
      } else if (hasCurrentSnapshot) {
        setSnapshotStatus('offline')
      }
      setError(true)
    } finally {
      if (requestId === loadRequestRef.current && listingsLoadedForUserRef.current !== userId) {
        listingsLoadedForUserRef.current = userId
        setListingsLoadedForUser(userId)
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
    void Promise.all([listMarketplaceDrafts('material', userId), listMarketplaceEditDrafts('material', userId)])
      .then(([savedDrafts, savedEdits]) => { if (active) { setDrafts(savedDrafts); setEditDrafts(savedEdits) } })
      .catch(() => { if (active) { setDrafts([]); setEditDrafts([]) } })
      .finally(() => { if (active) setDraftsLoadedForUser(userId) })
    return () => { active = false }
  }, [userId])

  async function deleteDraft(id: string) {
    if (!window.confirm('¿Eliminar este borrador de material?')) return
    try { await removeMarketplaceDraft('material', userId, id); setDrafts(current => current.filter(draft => draft.id !== id)) }
    catch { window.alert('No se pudo eliminar el borrador. Inténtalo de nuevo.') }
  }

  const itemCount = listings.length + drafts.length
  const filters = useMemo(() => MATERIAL_FILTERS.map((filter) => ({ ...filter, count: filter.id === 'all' ? itemCount : filter.id === 'draft' ? drafts.length : listings.filter((listing) => listing.status === filter.id).length })), [drafts.length, itemCount, listings])
  const visibleListings = statusFilter === 'all' || statusFilter === 'draft' ? (statusFilter === 'draft' ? [] : listings) : listings.filter((listing) => listing.status === statusFilter)
  const visibleDrafts = statusFilter === 'all' || statusFilter === 'draft' ? drafts : []

  return <AccountLayout active="materials" userRole={userRole} onNavigateAccount={onNavigateAccount} onNavigateFavorites={onNavigateFavorites} onNavigateMyProperties={onNavigateMyProperties} onNavigateMyServices={onNavigateMyServices} onNavigateMyMaterials={onNavigateMyMaterials} onNavigateAgentDashboard={onNavigateAgentDashboard}>
    <AccountListingsFrame eyebrow="Materiales" title="Mis materiales" description="Administra, edita y controla los anuncios de materiales que has publicado en la plataforma." itemCount={itemCount} itemLabel="anuncio o borrador" itemLabelPlural="anuncios o borradores" loading={loading || draftsLoading} loadingLabel="Cargando anuncios…" createLabel="Anunciar material" onCreate={onCreate} secondaryAction={<Button variant="ghost" className="min-h-10" onClick={() => void load()}><RefreshCw size={15} className="mr-2" />Actualizar</Button>} filters={filters} activeFilter={statusFilter} onFilterChange={(filter) => setStatusFilter(filter as MaterialFilter)} filterLabel="Filtrar materiales por estado">
      {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">No se pudieron cargar tus anuncios.<button className="ml-2 inline-flex min-h-10 items-center gap-1 font-bold underline" onClick={() => void load()}><RefreshCw size={14} />Reintentar</button></div>}
      {snapshotStatus !== 'none' && <p role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{snapshotStatus === 'refreshing' ? 'Mostrando tus datos guardados mientras actualizamos los anuncios.' : 'Mostrando la copia guardada en este dispositivo. Puede no incluir cambios recientes.'}</p>}
      {loading || draftsLoading ? <div role="status" className="flex min-h-48 items-center justify-center gap-2 text-sm text-neutral-500"><Loader2 className="animate-spin" size={18} />Cargando anuncios…</div> : !error && itemCount === 0 ? <div className="rounded-xl border border-dashed border-neutral-200 px-6 py-12 text-center"><p className="font-semibold text-neutral-800">Todavía no has publicado materiales</p><p className="mt-1 text-sm text-neutral-500">Crea un anuncio para que pase a revisión.</p><Button className="mt-4 min-h-11" onClick={onCreate}>Anunciar material</Button></div> : !error && visibleListings.length + visibleDrafts.length === 0 ? <div className="rounded-xl border border-dashed border-neutral-200 px-6 py-12 text-center text-sm text-neutral-600">No hay anuncios en este estado.</div> : <section aria-label="Tus anuncios" className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{visibleDrafts.map(draft => <MaterialDraftCard key={`draft:${draft.id}`} draft={draft} onResume={() => onResumeDraft?.(draft.id)} onDelete={() => void deleteDraft(draft.id)} />)}{visibleListings.map(listing => <MaterialCard key={listing.id} listing={listing} hasLocalEdit={editDrafts.some(draft => draft.targetId === listing.id && hasPendingMaterialEdit(listing, draft))} onEdit={() => onEdit(listing.id)} />)}</section>}
    </AccountListingsFrame>
  </AccountLayout>
}
