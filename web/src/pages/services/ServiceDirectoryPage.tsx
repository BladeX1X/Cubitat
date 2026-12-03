import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { BriefcaseBusiness, CalendarDays, CheckCircle2, MapPin } from 'lucide-react'
import { useSEO } from '../../shared/hooks/useSEO'
import { Button } from '../../shared/ui/button'
import { MarketplaceContactActions } from '../../shared/ui/MarketplaceContactActions'
import { MarketplaceCardImage } from '../../shared/ui/MarketplaceCardImage'
import { CatalogCardGallery } from '../../shared/ui/CatalogCardGallery'
import { MarketplaceListingDetail } from '../../shared/ui/MarketplaceListingDetail'
import { SaveMarketplaceListingButton } from '../../shared/ui/SaveMarketplaceListingButton'
import { CatalogCardFrame } from '../../shared/ui/CatalogCardFrame'
import { MarketplaceCardActions } from '../../shared/ui/MarketplaceCardActions'
import { MarketplaceDetailMap } from '../../modules/marketplace/MarketplaceDetailMap'
import { getCubanProvinceMapCenter } from '../../modules/maps/data/cubanProvinceMapCenters'
import { MarketplaceReportPanel } from '../../shared/ui/MarketplaceReportPanel'
import { FeaturedHomeServicesSection } from '../../shared/ui/FeaturedHomeServicesSection'
import { CatalogExplorerLayout } from '../../modules/catalog-explorer/CatalogExplorerLayout'
import { CatalogFilterToolbar } from '../../modules/catalog-explorer/CatalogFilterToolbar'
import { CatalogMap } from '../../modules/catalog-explorer/CatalogMap'
import { CatalogPagination, CATALOG_PAGE_SIZE } from '../../modules/catalog-explorer/CatalogPagination'
import { MarketplaceMapToggle } from '../../modules/marketplace/MarketplaceMapToggle'
import { MarketplaceCatalogHeader } from '../../modules/marketplace/MarketplaceCatalogHeader'
import { HOME_SERVICE_CATEGORIES, HOME_SERVICE_CATEGORY_LABELS, type HomeServiceCategory, type HomeServiceProvider } from '../../modules/home-services/types'
import { fetchHomeServiceProvider, fetchHomeServiceProviders, fetchHomeServiceProvidersForMap, sendHomeServiceInquiry } from '../../modules/home-services/homeServiceRepository'
import { EMPTY_CATALOG_MAP_SCOPE, getSelectedCatalogMapListingIds, preserveLoadedCatalogMapPhotos, selectCatalogMapGroup, updateCatalogMapViewport } from '../../modules/catalog-explorer/catalogMapScope'
import type { CatalogMapListing } from '../../modules/maps/types'
import { cubanMunicipalities, cubanProvinces } from '../../shared/data/cubaLocations'
import { createCatalogSnapshotCache } from '../../modules/catalog-explorer/catalogSnapshotCache'
import { preserveFreshCatalogPhotos } from '../../modules/catalog-explorer/preserveCatalogPhotos'
import { PHASE_FOUR_SVC_ENABLED } from '../../shared/config/features'
import '../marketplace/MarketplaceDirectoryMap.css'

type ServiceDirectoryPageProps = {
  onRequireLogin: () => void
  isActive?: boolean
}

const SERVICE_CATALOG_CACHE_TTL_MS = 45 * 60_000
const serviceCatalogCache = createCatalogSnapshotCache<{ items: HomeServiceProvider[]; total: number }>(SERVICE_CATALOG_CACHE_TTL_MS)

function serviceCatalogCacheKey(filters: { category: string; province: string; municipality: string; search: string; page: number }) {
  return JSON.stringify(filters)
}

function getSlugFromPath(): string | null {
  const parts = window.location.pathname.split('/').filter(Boolean)
  if (parts.length <= 1 || parts[0] !== 'servicios') return null
  try { return decodeURIComponent(parts[1]) } catch { return null }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('es', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(value))
}

export function ServiceDirectoryPage({ onRequireLogin, isActive = true }: ServiceDirectoryPageProps) {
  const [slug, setSlug] = useState<string | null>(getSlugFromPath)
  const [category, setCategory] = useState<HomeServiceCategory | ''>('')
  const [province, setProvince] = useState('')
  const [municipality, setMunicipality] = useState('')
  const [search, setSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const initialSnapshot = !slug ? serviceCatalogCache.get(serviceCatalogCacheKey({ category, province, municipality, search, page: currentPage })) : null
  const [providers, setProviders] = useState<HomeServiceProvider[]>(() => initialSnapshot?.items ?? [])
  const providersRef = useRef(providers)
  const [total, setTotal] = useState(() => initialSnapshot?.total ?? 0)
  const [provider, setProvider] = useState<HomeServiceProvider | null>(null)
  const [loading, setLoading] = useState(!initialSnapshot)
  const [loadError, setLoadError] = useState(false)
  const [message, setMessage] = useState('')
  const [inquiryState, setInquiryState] = useState<'idle' | 'sending' | 'sent' | 'error' | 'invalid'>('idle')
  const inquiryMessageLength = message.trim().length
  const inquiryMessageValid = inquiryMessageLength >= 10 && inquiryMessageLength <= 3000
  const [focusDetailTarget, setFocusDetailTarget] = useState<'inquiry' | null>(null)
  const [mapOpen, setMapOpen] = useState(false)
  const [mapProviders, setMapProviders] = useState<HomeServiceProvider[]>([])
  const [mapLoading, setMapLoading] = useState(false)
  const [mapError, setMapError] = useState(false)
  const [mapReloadKey, setMapReloadKey] = useState(0)
  const [mapScope, setMapScope] = useState(EMPTY_CATALOG_MAP_SCOPE)
  const hasLoadedRef = useRef(Boolean(initialSnapshot))
  const wasActiveRef = useRef(isActive)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => { providersRef.current = providers }, [providers])

  useSEO({
    enabled: isActive,
    title: provider ? `${provider.displayName} | Servicios para el hogar` : 'Profesionales del hogar | Cubitat',
    description: provider?.description || 'Encuentra profesionales para reparar, mejorar y cuidar tu hogar en Cuba.',
  })

  useEffect(() => {
    function syncPath() {
      const nextSlug = getSlugFromPath()
      if (nextSlug) {
        setLoading(true)
        setLoadError(false)
        setProvider(null)
      }
      setSlug(nextSlug)
    }
    window.addEventListener('popstate', syncPath)
    return () => window.removeEventListener('popstate', syncPath)
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError(false)
    setProvider(null)
    if (!slug) {
      const cacheKey = serviceCatalogCacheKey({ category, province, municipality, search, page: currentPage })
      const cached = serviceCatalogCache.get(cacheKey)
      if (cached) {
        hasLoadedRef.current = true
        setProviders(cached.items)
        setTotal(cached.total)
      }
      void fetchHomeServiceProviders({ category: category || undefined, province: province || undefined, municipality: municipality || undefined, search, offset: (currentPage - 1) * CATALOG_PAGE_SIZE, pageSize: CATALOG_PAGE_SIZE })
        .then(({ items, total: resultCount }) => { if (active) { const refreshed = preserveFreshCatalogPhotos(providersRef.current, items, (item) => item.galleryUrls, (item, galleryUrls) => ({ ...item, galleryUrls })); setProviders(refreshed); setTotal(resultCount); serviceCatalogCache.set(cacheKey, { items: refreshed, total: resultCount }) } })
        .catch(() => { if (active && !cached) setLoadError(true) })
        .finally(() => { if (active) { hasLoadedRef.current = true; setLoading(false) } })
    } else {
      void fetchHomeServiceProvider(slug).then((item) => {
        if (!active) return
        setProvider(item)
      }).catch(() => { if (active) setLoadError(true) })
        .finally(() => { if (active) { hasLoadedRef.current = true; setLoading(false) } })
    }
    return () => { active = false }
  }, [slug, category, province, municipality, search, currentPage, reloadKey])

  useEffect(() => {
    if (isActive && !wasActiveRef.current && hasLoadedRef.current) setReloadKey((key) => key + 1)
    if (!isActive && wasActiveRef.current) {
      setMapOpen(false)
      setMapScope(EMPTY_CATALOG_MAP_SCOPE)
      if (slug) {
        setProvider(null)
        setSlug(null)
      }
    }
    wasActiveRef.current = isActive
  }, [isActive, slug])

  useEffect(() => {
    if (!provider || !focusDetailTarget) return
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById('service-inquiry')
      if (target) {
        target.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
        target.focus()
      }
      setFocusDetailTarget(null)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [provider, focusDetailTarget])

  useEffect(() => {
    if (slug || !mapOpen) return
    let active = true
    setMapLoading(true)
    setMapError(false)
    setMapScope(EMPTY_CATALOG_MAP_SCOPE)
    void fetchHomeServiceProvidersForMap({ category: category || undefined, province: province || undefined, municipality: municipality || undefined, search })
      .then((items) => { if (active) setMapProviders(items) })
      .catch(() => { if (active) setMapError(true) })
      .finally(() => { if (active) setMapLoading(false) })
    return () => { active = false }
  }, [slug, mapOpen, category, province, municipality, search, mapReloadKey])

  const visibleMapProviders = useMemo(() => {
    if (!mapOpen || mapScope.listingIds === null) return null
    const ids = new Set(mapScope.listingIds)
    const selectedProviders = mapProviders.filter((item) => ids.has(item.id))
    return preserveLoadedCatalogMapPhotos(
      selectedProviders,
      providers,
      (item) => item.galleryUrls,
      (item, galleryUrls) => ({ ...item, galleryUrls }),
    )
  }, [mapOpen, mapProviders, mapScope.listingIds, providers])
  const displayedProviders = visibleMapProviders ?? providers
  const mapListings = useMemo<CatalogMapListing[]>(() => mapProviders.map((item) => ({
    id: item.id,
    title: item.displayName,
    location: [...item.municipalities, item.province].filter(Boolean).join(', '),
    coordinates: item.coordinates,
    label: HOME_SERVICE_CATEGORY_LABELS[item.category],
  })), [mapProviders])

  function openProvider(item: HomeServiceProvider, target: 'inquiry' | null = null) {
    setLoading(true)
    setLoadError(false)
    setProvider(null)
    window.history.pushState(null, '', `/servicios/${encodeURIComponent(item.slug)}`)
    setFocusDetailTarget(target)
    setSlug(item.slug)
    setInquiryState('idle')
    window.scrollTo({ top: 0 })
  }

  function backToDirectory() {
    window.history.pushState(null, '', '/servicios')
    setFocusDetailTarget(null)
    setSlug(null)
    setInquiryState('idle')
    window.scrollTo({ top: 0 })
  }

  function handlePageChange(page: number) {
    setCurrentPage(page)
    const marker = document.getElementById('catalog-pagination-start')
    if (marker && typeof marker.scrollIntoView === 'function') {
      marker.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  async function submitInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!provider) return
    const trimmed = message.trim()
    if (trimmed.length < 10 || trimmed.length > 3000) {
      setInquiryState('invalid')
      return
    }
    setInquiryState('sending')
    try {
      await sendHomeServiceInquiry(provider.id, trimmed)
      setMessage('')
      setInquiryState('sent')
    } catch (error) {
      if (error instanceof Error && error.message === 'AUTH_REQUIRED') onRequireLogin()
      setInquiryState('error')
    }
  }

  if (slug) {
    if (loading) return <main className="mx-auto min-h-[55vh] max-w-xl px-4 py-24 text-center" aria-label="Cargando ficha de servicio" aria-busy="true"><div className="mx-auto h-10 w-10 animate-pulse rounded-full bg-emerald-100" /><p role="status" className="mt-4 text-neutral-600">Cargando perfil…</p></main>
    if (loadError) return <main className="mx-auto min-h-[55vh] max-w-xl px-4 py-24 text-center" role="alert"><h1 className="text-2xl font-bold">No se pudo cargar el perfil</h1><p className="mt-2 text-neutral-600">Comprueba la conexión e inténtalo de nuevo.</p><Button className="mt-5" onClick={() => setReloadKey((key) => key + 1)}>Reintentar</Button><Button className="mt-5 ml-2" variant="outline" onClick={backToDirectory}>Volver al directorio</Button></main>
    if (!provider) return <main className="mx-auto min-h-[55vh] max-w-xl px-4 py-24 text-center"><h1 className="text-2xl font-bold">Servicio no disponible</h1><p className="mt-2 text-neutral-600">Este perfil no existe o todavía no está publicado.</p><Button className="mt-5" onClick={backToDirectory}>Volver al directorio</Button></main>
    return (
      <>
        <MarketplaceListingDetail
          backLabel="Volver al directorio"
          breadcrumb="Servicios"
          category={HOME_SERVICE_CATEGORY_LABELS[provider.category]}
          title={provider.displayName}
          location={[...provider.municipalities, provider.province].filter(Boolean).join(' · ')}
          summary={`Actualizado ${formatDate(provider.updatedAt)}`}
          images={provider.galleryUrls}
          imageLabel={`Fotos de ${provider.displayName}`}
          imageUnavailable={provider.photoUnavailable}
          imageFallback={<div className="marketplace-detail-image-fallback"><BriefcaseBusiness size={54} /><span>{provider.photoUnavailable ? 'Fotos no disponibles temporalmente' : 'Fotos del servicio'}</span></div>}
          renderImage={(src, index, eager) => <MarketplaceCardImage src={src} alt={`${provider.displayName}, trabajo ${index + 1}`} eager={eager} className="property-photo-slide" fallback={<div className="marketplace-detail-image-fallback"><BriefcaseBusiness size={54} /><span>Foto no disponible</span></div>} />}
          favoriteAction={PHASE_FOUR_SVC_ENABLED && <SaveMarketplaceListingButton listingType="service" listingId={provider.id} listingTitle={provider.displayName} className="marketplace-detail-favorite" showLabel iconSize={19} />}
          mapLabel={`Mapa del servicio en ${[...provider.municipalities, provider.province].filter(Boolean).join(' · ')}`}
          mapContent={<MarketplaceDetailMap center={provider.coordinates ? [provider.coordinates.longitude, provider.coordinates.latitude] : getCubanProvinceMapCenter(provider.province)} listingId={provider.id} locationLabel={provider.province} showApproximateArea={Boolean(provider.coordinates)} />}
          contactActions={<div id="marketplace-contact"><MarketplaceContactActions listingType="service" listingId={provider.id} listingTitle={provider.displayName} listingLocation={[...provider.municipalities, provider.province].filter(Boolean).join(', ')} onMissing={() => openProvider(provider, 'inquiry')} /></div>}
          contactPanel={(
            <>
              <h2>Contactar al profesional</h2>
              <p className="marketplace-contact-meta"><CalendarDays size={12} aria-hidden="true" /> Actualizado {formatDate(provider.updatedAt)}</p>
              <form className="marketplace-inquiry-form" onSubmit={submitInquiry}>
                <label className="marketplace-inquiry-label" htmlFor="service-inquiry">Tu mensaje</label>
                <textarea id="service-inquiry" value={message} onChange={(event) => { setMessage(event.target.value); setInquiryState('idle') }} minLength={10} maxLength={3000} required rows={4} disabled={inquiryState === 'sending'} className="marketplace-inquiry-textarea" placeholder="Cuéntale qué trabajo necesitas…" />
                <Button className="marketplace-inquiry-submit" type="submit" disabled={inquiryState === 'sending' || !inquiryMessageValid}>{inquiryState === 'sending' ? 'Enviando…' : 'Enviar consulta'}</Button>
                {inquiryState === 'sent' && <p role="status" className="mt-3 text-sm text-emerald-800">Consulta enviada. No crea una contratación ni reserva.</p>}
                {inquiryState === 'error' && <p role="alert" className="mt-3 text-sm text-red-700">No se pudo enviar. Inicia sesión y vuelve a intentarlo.</p>}
                {inquiryState === 'invalid' && <p role="alert" className="mt-3 text-sm text-red-700">Escribe un mensaje de al menos 10 caracteres.</p>}
              </form>
            </>
          )}
          onBack={backToDirectory}
          footer={<FeaturedHomeServicesSection excludeId={provider.id} />}
        >
          <section className="marketplace-detail-panel">
            <h2>Información del servicio</h2>
            <div className="marketplace-detail-facts">
              <div className="marketplace-detail-fact"><strong>{HOME_SERVICE_CATEGORY_LABELS[provider.category]}</strong><span>Categoría</span></div>
              <div className="marketplace-detail-fact"><strong>{provider.province}</strong><span>Provincia</span></div>
              <div className="marketplace-detail-fact"><strong>{provider.municipalities.length || 'Consultar'}</strong><span>Municipios de cobertura</span></div>
              <div className="marketplace-detail-fact"><strong>{formatDate(provider.updatedAt)}</strong><span>Última actualización</span></div>
            </div>
          </section>
          <section className="marketplace-detail-panel">
            <h2>Descripción del servicio</h2>
            <p>{provider.description}</p>
          </section>
          <section className="marketplace-detail-panel">
            <h2>Área de servicio</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {(provider.municipalities.length ? provider.municipalities : ['Cobertura por confirmar']).map((municipality) => <span key={municipality} className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-2 text-sm text-emerald-900"><CheckCircle2 size={15} aria-hidden="true" />{municipality}</span>)}
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-2 text-sm text-emerald-900"><MapPin size={15} aria-hidden="true" />{provider.province}</span>
            </div>
            <p className="text-xs">Perfil comercial. Cubitat no certifica licencias ni garantiza el servicio.</p>
          </section>
          <MarketplaceReportPanel listingType="service" listingId={provider.id} listingTitle={provider.displayName} />
        </MarketplaceListingDetail>
      </>
    )
  }

  if (loading && !hasLoadedRef.current) return <main className="mx-auto min-h-[70vh] max-w-6xl px-4 py-12" aria-label="Cargando servicios"><div className="animate-pulse space-y-4"><div className="h-8 w-64 rounded bg-neutral-200" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-64 rounded-2xl bg-neutral-200" />)}</div></div></main>
  if (loadError && !hasLoadedRef.current) return <main className="mx-auto min-h-[55vh] max-w-xl px-4 py-24 text-center"><h1 className="text-2xl font-bold">No se pudo cargar el directorio</h1><p className="mt-2 text-neutral-600">Comprueba la conexión e inténtalo de nuevo.</p><Button className="mt-5" onClick={() => setReloadKey((key) => key + 1)}>Reintentar</Button></main>

  const resultsContent = loadError ? (
    <section role="alert" className="rounded-2xl border border-amber-200 bg-white px-5 py-10 text-center">
      <h2 className="text-lg font-bold">No se pudieron actualizar los resultados</h2>
      <p className="mt-2 text-sm text-neutral-600">Comprueba la conexión e inténtalo de nuevo.</p>
      <Button className="mt-5" onClick={() => setReloadKey((key) => key + 1)}>Reintentar</Button>
    </section>
  ) : displayedProviders.length === 0 ? (
    <section className="rounded-2xl border border-dashed border-neutral-300 bg-white px-5 py-14 text-center">
      <h2 className="text-lg font-bold">No encontramos profesionales con esos filtros</h2>
      <p className="mt-2 text-sm text-neutral-600">Prueba otra palabra, categoría, provincia o municipio.</p>
    </section>
  ) : (
    <section className="catalog-card-grid" aria-label="Profesionales disponibles">
      {displayedProviders.map((item, index) => (
        <CatalogCardFrame key={item.id} className="marketplace-listing-card">
          <CatalogCardGallery
            images={item.galleryUrls}
            label={item.displayName}
            eager={index < 2}
            fallback={<div role="status" className="flex h-full items-center justify-center bg-emerald-50 text-emerald-800"><BriefcaseBusiness size={36} /><span className="sr-only">Foto no disponible</span></div>}
            renderImage={(src, _imageIndex, eager) => <MarketplaceCardImage src={src} alt="" eager={eager} className="property-photo-slide" fallback={<div className="flex h-full items-center justify-center bg-emerald-50 text-emerald-800"><BriefcaseBusiness size={36} /><span className="sr-only">Foto no disponible</span></div>} />}
            overlay={PHASE_FOUR_SVC_ENABLED && <SaveMarketplaceListingButton listingType="service" listingId={item.id} listingTitle={item.displayName} />}
          />
          <button type="button" onClick={() => openProvider(item)} className="catalog-card__open focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700">
            <div className="catalog-card__content">
              <p className="catalog-card__category">{HOME_SERVICE_CATEGORY_LABELS[item.category]}</p>
              <h2 className="catalog-card__title">{item.displayName}</h2>
              <p className="catalog-card__location"><MapPin size={15} />{item.municipalities.length ? `${item.municipalities.join(', ')} · ` : ''}{item.province}</p>
              <p className="catalog-card__description mt-3">{item.description}</p>
              <span className="catalog-card__more">Ver perfil →</span>
            </div>
          </button>
          <MarketplaceCardActions listingType="service" listingId={item.id} listingTitle={item.displayName} listingLocation={[...item.municipalities, item.province].filter(Boolean).join(', ')} onMissing={() => openProvider(item, 'inquiry')} />
        </CatalogCardFrame>
      ))}
    </section>
  )
  const totalPages = Math.ceil(total / CATALOG_PAGE_SIZE)

  return (
    <main className="marketplace-directory-map-page min-h-[75vh] bg-neutral-50 px-4 py-4 sm:px-6 sm:py-6">
      <div className={`mx-auto ${mapOpen ? 'max-w-screen-2xl' : 'max-w-6xl'}`}>
        {import.meta.env.MODE === 'phase34-dev' && <span className="marketplace-directory-dev-badge">Entorno de pruebas · DEV</span>}
        <div id="catalog-pagination-start" style={{ height: '1px', marginBottom: '-1px' }} />
        {isActive && !slug && <MarketplaceMapToggle mapId="service-coordinate-map" open={mapOpen} className={mapOpen ? 'is-map-open' : ''} onToggle={() => { setMapScope(EMPTY_CATALOG_MAP_SCOPE); setMapOpen((open) => !open) }} />}
        <CatalogExplorerLayout className="marketplace-directory-layout" catalogClassName="marketplace-directory-catalog" mapClassName="marketplace-directory-map" mapOpen={mapOpen} mapId="service-coordinate-map" mapBusy={mapLoading} toolbar={
          <MarketplaceCatalogHeader
            title="Servicios para el hogar"
            description="Encuentra profesionales para reparar, mejorar y cuidar tu hogar en Cuba."
            resultCount={visibleMapProviders
              ? `${visibleMapProviders.length} ${visibleMapProviders.length === 1 ? 'profesional en el área visible' : 'profesionales en el área visible'}`
              : `${total} ${total === 1 ? 'profesional disponible' : 'profesionales disponibles'}`}
          >
            <CatalogFilterToolbar label="Filtros de profesionales" resultLabel="profesionales" resultCount={visibleMapProviders?.length ?? total} activeFiltersCount={[category, province, municipality, search].filter(Boolean).length} onClearFilters={() => { setCategory(''); setProvince(''); setMunicipality(''); setSearch(''); setCurrentPage(1) }}
            search={<label><span className="sr-only">Buscar servicio</span><input aria-label="Buscar servicio" type="search" value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1) }} className="marketplace-filter-search" placeholder="Plomería, electricidad…" /></label>}
            filters={<>
              <label><span className="sr-only">Categoría</span><select aria-label="Categoría" value={category} onChange={(event) => { setCategory(event.target.value as HomeServiceCategory | ''); setCurrentPage(1) }}><option value="">Todas las categorías</option>{HOME_SERVICE_CATEGORIES.map((value) => <option key={value} value={value}>{HOME_SERVICE_CATEGORY_LABELS[value]}</option>)}</select></label>
              <label><span className="sr-only">Provincia</span><select aria-label="Provincia" value={province} onChange={(event) => { setProvince(event.target.value); setMunicipality(''); setCurrentPage(1) }}><option value="">Toda Cuba</option>{cubanProvinces.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
              <label><span className="sr-only">Municipio</span><select aria-label="Municipio" value={municipality} onChange={(event) => { setMunicipality(event.target.value); setCurrentPage(1) }} disabled={!province}><option value="">Todos los municipios</option>{(province ? cubanMunicipalities[province] ?? [] : []).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
            </>}
          />
          </MarketplaceCatalogHeader>
        } map={
          mapError
            ? <div role="alert" className="map-card map-error-state"><p>No se pudieron cargar las ubicaciones.</p><Button onClick={() => setMapReloadKey((key) => key + 1)}>Reintentar</Button><Button variant="outline" onClick={() => setMapOpen(false)}>Cerrar mapa</Button></div>
            : <CatalogMap mode="listings" listings={mapListings} listingLabel="profesionales" selectedListingId={getSelectedCatalogMapListingIds(mapScope)?.[0]} selectedListingIds={getSelectedCatalogMapListingIds(mapScope)} onSelectListing={(id) => setMapScope(selectCatalogMapGroup([id]))} onSelectCluster={(ids) => setMapScope(selectCatalogMapGroup(ids))} onViewportChange={(ids) => setMapScope((scope) => updateCatalogMapViewport(scope, ids))} onClose={() => setMapOpen(false)} />
        }>

          <div className="marketplace-directory-results" aria-busy={loading}>
            {loading && <span role="status" aria-label="Actualizando profesionales" className="sr-only">Actualizando resultados…</span>}
            {resultsContent}
            {!visibleMapProviders && <CatalogPagination currentPage={currentPage} totalPages={totalPages} disabled={loading} onPageChange={handlePageChange} />}
          </div>
        </CatalogExplorerLayout>
      </div>
    </main>
  )
}
