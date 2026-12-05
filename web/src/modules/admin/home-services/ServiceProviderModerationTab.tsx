import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, ImageOff, Loader2, X } from 'lucide-react'
import { supabase } from '../../../shared/lib/supabaseClient'
import { logSafeEvent, sanitizeErrorReason } from '../../../shared/lib/logger'
import { Button } from '../../../shared/ui/button'
import { ModerationReasonDialog, type ModerationReasonAction } from '../components/ModerationReasonDialog'
import { AdminModuleHeader } from '../components/AdminModuleHeader'
import { AdminReviewCard } from '../components/AdminReviewCard'
import { AdminMarketplaceQueue } from '../components/AdminMarketplaceQueue'
import { HOME_SERVICE_CATEGORY_LABELS } from '../../home-services/types'
import { getHomeServicePhotoBucket, isHomeServicePhotoPath, HOME_SERVICE_PHOTO_BUCKET, HOME_SERVICE_LEGACY_PHOTO_BUCKET } from '../../home-services/homeServicePhotos'

type QueueRecord = {
  id: string
  title: string
  category: string
  description: string
  province: string
  municipalities: string[]
  status: string
  createdAt: string
  updatedAt: string
  photos: string[]
  photoCount: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseRows(value: unknown): QueueRecord[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.created_at !== 'string') return []
    const title = item.display_name
    const description = item.description
    const category = item.category
    if (typeof title !== 'string' || typeof category !== 'string' || typeof description !== 'string'
      || typeof item.status !== 'string') return []
    return [{
      id: item.id,
      title,
      category,
      description,
      province: typeof item.province === 'string' ? item.province : '',
      municipalities: Array.isArray(item.municipalities) ? item.municipalities.filter((municipality): municipality is string => typeof municipality === 'string') : [],
      status: item.status,
      createdAt: item.created_at,
      updatedAt: typeof item.updated_at === 'string' ? item.updated_at : item.created_at,
      photos: Array.isArray(item.gallery_urls) ? item.gallery_urls.filter((path): path is string => typeof path === 'string' && isHomeServicePhotoPath(path)).slice(0, 10) : [],
      photoCount: Array.isArray(item.gallery_urls) ? item.gallery_urls.length : 0,
      searchDetails: Array.isArray(item.municipalities) ? item.municipalities.filter((municipality): municipality is string => typeof municipality === 'string').join(' ') : '',
    }]
  })
}

async function signServiceQueuePhotos(records: QueueRecord[]): Promise<QueueRecord[]> {
  const references = Array.from(new Set(records.flatMap((record) => record.photos)))
  const signedByPath = new Map<string, string>()
  for (const bucket of [HOME_SERVICE_PHOTO_BUCKET, HOME_SERVICE_LEGACY_PHOTO_BUCKET]) {
    const paths = references.filter((path) => getHomeServicePhotoBucket(path) === bucket)
    for (let offset = 0; offset < paths.length; offset += 100) {
      try {
        const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths.slice(offset, offset + 100), 300)
        if (error) throw error
        for (const item of data ?? []) if (item.path && item.signedUrl) signedByPath.set(item.path, item.signedUrl)
      } catch (error) {
        logSafeEvent({ module: 'admin', action: 'sign_service_moderation_photos', level: 'warn', code: sanitizeErrorReason(error) })
      }
    }
  }
  return records.map((record) => ({ ...record, photos: record.photos.flatMap((path) => signedByPath.has(path) ? [signedByPath.get(path)!] : []) }))
}

export function ServiceProviderModerationTab() {
  const [records, setRecords] = useState<QueueRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [reasonRequest, setReasonRequest] = useState<{ record: QueueRecord; action: ModerationReasonAction } | null>(null)
  const [reason, setReason] = useState('')

  const loadQueue = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const columns = 'id, display_name, category, description, province, municipalities, gallery_urls, status, created_at, updated_at'
      const pageSize = 100
      const pendingRows: unknown[] = []
      for (let offset = 0; ; offset += pageSize) {
        const { data, error: queryError } = await supabase.from('home_service_providers')
          .select(columns)
          .eq('status', 'pending_review')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + pageSize - 1)
        if (queryError) throw queryError
        const page = Array.isArray(data) ? data : []
        pendingRows.push(...page)
        if (page.length < pageSize) break
      }

      const { data: publishedRows, error: publishedError } = await supabase.from('home_service_providers')
        .select(columns)
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(0, pageSize - 1)
      if (publishedError) throw publishedError
      const rows = [...pendingRows, ...(Array.isArray(publishedRows) ? publishedRows : [])]
      const allRecords = parseRows(rows).sort((left, right) => right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id))
      setRecords(await signServiceQueuePhotos(allRecords))
    } catch (loadError) {
      setError(true)
      logSafeEvent({ module: 'admin', action: 'load_phase4_moderation_queue', level: 'error', code: sanitizeErrorReason(loadError) })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadQueue() }, [loadQueue])

  async function moderate(record: QueueRecord, action: 'approve' | 'reject' | 'pause', moderationReason: string | null = null) {
    setPendingId(record.id)
    try {
      const { error: moderationError } = await supabase.rpc('moderate_home_service_provider', {
        p_provider_id: record.id,
        p_action: action,
        p_reason: moderationReason,
      })
      if (moderationError) {
        logSafeEvent({ module: 'admin', action: 'moderate_home_service_provider', level: 'error', code: sanitizeErrorReason(moderationError) })
        setError(true)
        return
      }
      setReasonRequest(null)
      setReason('')
      await loadQueue()
    } catch (moderationError) {
      logSafeEvent({ module: 'admin', action: 'moderate_home_service_provider', level: 'error', code: sanitizeErrorReason(moderationError) })
      setError(true)
    } finally {
      setPendingId(null)
    }
  }

  function requestReason(record: QueueRecord, action: ModerationReasonAction) {
    setReason('')
    setReasonRequest({ record, action })
  }

  function confirmReason() {
    if (!reasonRequest || reason.trim().length < 5) return
    void moderate(reasonRequest.record, reasonRequest.action, reason.trim())
  }

  return (
    <section aria-labelledby="phase4-moderation-title" className="space-y-5">
      <AdminModuleHeader titleId="phase4-moderation-title" title="Revisión de profesionales" description="Aprueba o rechaza perfiles nuevos y pausa perfiles activos. Solo para administradores." onRefresh={() => void loadQueue()} refreshing={loading} refreshLabel="Actualizar cola" />
      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><AlertTriangle size={18} className="mt-0.5 shrink-0" /><span>No se pudo cargar o actualizar la cola. Comprueba tu acceso de administrador y que la migración esté aplicada.</span></div>}
      {loading ? <div className="flex items-center justify-center gap-2 rounded-2xl border border-neutral-100 bg-white py-14 text-sm text-neutral-500"><Loader2 size={19} className="animate-spin" />Cargando solicitudes…</div> : <AdminMarketplaceQueue records={records} itemLabel="perfiles" categoryLabels={HOME_SERVICE_CATEGORY_LABELS}>
        {(filteredRecords) => filteredRecords.length === 0 ? <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center"><p className="font-semibold text-neutral-800">No hay perfiles que coincidan</p><p className="mt-1 text-sm text-neutral-500">Prueba otra categoría, provincia o estado.</p></div> : <div className="space-y-4">{filteredRecords.map((record) => <AdminReviewCard
          key={record.id}
          label={record.title}
          title={record.title}
          kind={`Profesional · ${HOME_SERVICE_CATEGORY_LABELS[record.category as keyof typeof HOME_SERVICE_CATEGORY_LABELS] ?? record.category}`}
          status={record.status === 'pending_review' ? 'Pendiente' : 'Publicado'}
          location={record.province}
          receivedAt={`Recibido ${new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(new Date(record.createdAt))}`}
          actions={record.status === 'pending_review' ? <>
            <Button type="button" className="min-h-11" disabled={pendingId === record.id} onClick={() => void moderate(record, 'approve')}><Check size={16} className="mr-2" />Aprobar</Button>
            <Button type="button" variant="outline" className="min-h-11 text-red-700" disabled={pendingId === record.id} onClick={() => requestReason(record, 'reject')}><X size={16} className="mr-2" />Rechazar</Button>
          </> : <Button type="button" variant="outline" className="min-h-11 text-amber-800" disabled={pendingId === record.id} onClick={() => requestReason(record, 'pause')}>Pausar perfil</Button>}
        >
          <p className="whitespace-pre-line text-sm leading-6 text-neutral-700">{record.description}</p>
          <dl className="grid gap-3 rounded-xl bg-neutral-50 p-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-neutral-500">Provincia</dt><dd className="font-semibold text-neutral-800">{record.province || 'No indicada'}</dd></div>
            <div><dt className="text-xs text-neutral-500">Municipios de cobertura</dt><dd className="font-semibold text-neutral-800">{record.municipalities.length ? record.municipalities.join(', ') : 'Toda la provincia / no especificados'}</dd></div>
            <div><dt className="text-xs text-neutral-500">Recibido</dt><dd className="font-semibold text-neutral-800">{new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(new Date(record.createdAt))}</dd></div>
            <div><dt className="text-xs text-neutral-500">Última actualización</dt><dd className="font-semibold text-neutral-800">{new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(new Date(record.updatedAt))}</dd></div>
          </dl>
          <section aria-label={`Fotos de ${record.title}`}>
            <h4 className="mb-2 text-sm font-semibold">Fotos del perfil ({record.photoCount})</h4>
            {record.photos.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{record.photos.map((photo, index) => <a key={photo} href={photo} target="_blank" rel="noreferrer" aria-label={`Abrir foto ${index + 1} de ${record.title}`} className="block overflow-hidden rounded-lg bg-neutral-100"><img src={photo} alt={`Foto ${index + 1} de ${record.title}`} loading="lazy" className="h-32 w-full object-cover" /></a>)}</div> : <div className="flex min-h-16 items-center gap-2 rounded-lg bg-neutral-50 px-4 text-sm text-neutral-500"><ImageOff size={18} aria-hidden="true" />{record.photoCount ? 'No se pudieron cargar las fotos. Actualiza la cola para volver a intentarlo.' : 'Este perfil no tiene fotos.'}</div>}
          </section>
        </AdminReviewCard>)}</div>}
      </AdminMarketplaceQueue>}
      <p className="text-xs text-neutral-500">Los perfiles son anuncios comerciales, no certificaciones ni garantías. Cada decisión queda registrada en la bitácora propia del módulo de servicios.</p>
      <ModerationReasonDialog action={reasonRequest?.action ?? null} itemType="perfil profesional" itemTitle={reasonRequest?.record.title ?? ''} reason={reason} isProcessing={Boolean(reasonRequest && pendingId === reasonRequest.record.id)} onReasonChange={setReason} onCancel={() => { setReasonRequest(null); setReason('') }} onConfirm={confirmReason} />
    </section>
  )
}
