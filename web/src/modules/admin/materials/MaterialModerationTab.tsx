import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, ImageOff, Loader2, X } from 'lucide-react'
import { supabase } from '../../../shared/lib/supabaseClient'
import { logSafeEvent, sanitizeErrorReason } from '../../../shared/lib/logger'
import { Button } from '../../../shared/ui/button'
import { ModerationReasonDialog, type ModerationReasonAction } from '../components/ModerationReasonDialog'
import { fetchMaterialModerationQueue, type MaterialModerationRecord } from './materialModerationRepository'
import { AdminModuleHeader } from '../components/AdminModuleHeader'
import { AdminReviewCard } from '../components/AdminReviewCard'
import { AdminMarketplaceQueue } from '../components/AdminMarketplaceQueue'
import { MATERIAL_CATEGORY_LABELS } from '../../materials/types'

export function MaterialModerationTab() {
  const [records, setRecords] = useState<MaterialModerationRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [reasonRequest, setReasonRequest] = useState<{ record: MaterialModerationRecord; action: ModerationReasonAction } | null>(null)
  const [reason, setReason] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      setRecords(await fetchMaterialModerationQueue())
    } catch (loadError) {
      setError(true)
      logSafeEvent({ module: 'admin', action: 'load_material_moderation_queue', level: 'error', code: sanitizeErrorReason(loadError) })
    } finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  async function moderate(record: MaterialModerationRecord, action: 'approve' | 'reject' | 'pause', moderationReason: string | null = null) {
    setPendingId(record.id)
    try {
      const { error: callError } = await supabase.rpc('moderate_material_listing', {
        p_listing_id: record.id, p_action: action, p_reason: moderationReason,
      })
      if (callError) {
        setError(true)
        logSafeEvent({ module: 'admin', action: 'moderate_material_listing', level: 'error', code: sanitizeErrorReason(callError) })
        return
      }
      setReasonRequest(null)
      setReason('')
      await load()
    } catch (moderationError) {
      setError(true)
      logSafeEvent({ module: 'admin', action: 'moderate_material_listing', level: 'error', code: sanitizeErrorReason(moderationError) })
    } finally {
      setPendingId(null)
    }
  }

  function requestReason(record: MaterialModerationRecord, action: ModerationReasonAction) {
    setReason('')
    setReasonRequest({ record, action })
  }

  function confirmReason() {
    if (!reasonRequest || reason.trim().length < 5) return
    void moderate(reasonRequest.record, reasonRequest.action, reason.trim())
  }

  return (
    <section aria-labelledby="material-moderation-title" className="space-y-5">
      <AdminModuleHeader titleId="material-moderation-title" title="Moderación de materiales" description="Los anuncios pasan por revisión antes de publicarse. Solo para administradores." onRefresh={() => void load()} refreshing={loading} refreshLabel="Actualizar anuncios" />
      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><AlertTriangle size={18} />No se pudo cargar o actualizar la cola. Comprueba tu acceso de administrador y que la migración esté aplicada.</div>}
      {loading ? <div role="status" className="flex items-center justify-center gap-2 rounded-2xl border border-neutral-100 bg-white py-14 text-sm text-neutral-500"><Loader2 size={18} className="animate-spin" />Cargando anuncios…</div> : <AdminMarketplaceQueue records={records.map((record) => ({ ...record, searchDetails: `${record.municipality ?? ''} ${record.availability}` }))} itemLabel="anuncios" categoryLabels={MATERIAL_CATEGORY_LABELS}>
        {(filteredRecords) => filteredRecords.length === 0 ? <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center"><p className="font-semibold">No hay anuncios que coincidan</p><p className="mt-1 text-sm text-neutral-500">Prueba otra categoría, provincia o estado.</p></div> : <div className="space-y-4">{filteredRecords.map((record) => <AdminReviewCard
          key={record.id}
          label={record.title}
          title={record.title}
          kind={`Material · ${MATERIAL_CATEGORY_LABELS[record.category as keyof typeof MATERIAL_CATEGORY_LABELS] ?? record.category}`}
          status={record.status === 'pending_review' ? 'Pendiente' : 'Publicado'}
          location={[record.municipality, record.province].filter(Boolean).join(', ')}
          receivedAt={`Recibido ${new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(new Date(record.createdAt))}`}
          actions={record.status === 'pending_review' ? <>
            <Button className="min-h-11" disabled={pendingId === record.id} onClick={() => void moderate(record, 'approve')}><Check size={16} className="mr-2" />Aprobar</Button>
            <Button variant="outline" className="min-h-11 text-red-700" disabled={pendingId === record.id} onClick={() => requestReason(record, 'reject')}><X size={16} className="mr-2" />Rechazar</Button>
          </> : <Button variant="outline" className="min-h-11 text-amber-800" disabled={pendingId === record.id} onClick={() => requestReason(record, 'pause')}>Pausar anuncio</Button>}
        >
          <p className="whitespace-pre-line text-sm leading-6 text-neutral-700">{record.description}</p>
          <dl className="grid gap-3 rounded-xl bg-neutral-50 p-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div><dt className="text-xs text-neutral-500">Precio declarado</dt><dd className="font-semibold text-neutral-800">{record.price === null ? 'No indicado' : `${new Intl.NumberFormat('es').format(record.price)} ${record.currency}`}</dd></div>
            <div><dt className="text-xs text-neutral-500">Disponibilidad declarada</dt><dd className="font-semibold text-neutral-800">{{ available: 'Disponible', limited: 'Disponibilidad limitada', out_of_stock: 'Agotado', made_to_order: 'Por encargo' }[record.availability] ?? record.availability}</dd></div>
            <div><dt className="text-xs text-neutral-500">Última actualización</dt><dd className="font-semibold text-neutral-800">{new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(new Date(record.updatedAt))}</dd></div>
          </dl>
          <section aria-label={`Fotos de ${record.title}`}>
            <h4 className="mb-2 text-sm font-semibold">Fotos del anuncio ({record.photoCount})</h4>
            {record.photos.length > 0 ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{record.photos.map((photo, index) => <a key={photo} href={photo} target="_blank" rel="noreferrer" aria-label={`Abrir foto ${index + 1} de ${record.title}`} className="block overflow-hidden rounded-lg bg-neutral-100"><img src={photo} alt={`Foto ${index + 1} de ${record.title}`} loading="lazy" className="h-32 w-full object-cover" /></a>)}</div> : <div className="flex min-h-20 items-center gap-2 rounded-lg bg-neutral-50 px-4 text-sm text-neutral-500"><ImageOff size={18} aria-hidden="true" />{record.photoCount > 0 ? 'No se pudieron cargar las fotos. Actualiza la cola para volver a intentarlo.' : 'Este anuncio no tiene fotos.'}</div>}
          </section>
        </AdminReviewCard>)}</div>}
      </AdminMarketplaceQueue>}
      <p className="text-xs text-neutral-500">Precio y disponibilidad son datos declarados por el vendedor, no una reserva ni garantía de inventario. La bitácora conserva cada decisión.</p>
      <ModerationReasonDialog action={reasonRequest?.action ?? null} itemType="anuncio de material" itemTitle={reasonRequest?.record.title ?? ''} reason={reason} isProcessing={Boolean(reasonRequest && pendingId === reasonRequest.record.id)} onReasonChange={setReason} onCancel={() => { setReasonRequest(null); setReason('') }} onConfirm={confirmReason} />
    </section>
  )
}
