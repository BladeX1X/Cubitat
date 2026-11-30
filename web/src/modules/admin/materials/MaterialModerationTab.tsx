import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, ImageOff, Loader2, RefreshCw, X } from 'lucide-react'
import { supabase } from '../../../shared/lib/supabaseClient'
import { logSafeEvent, sanitizeErrorReason } from '../../../shared/lib/logger'
import { Button } from '../../../shared/ui/button'
import { ModerationReasonDialog, type ModerationReasonAction } from '../components/ModerationReasonDialog'
import { fetchMaterialModerationQueue, type MaterialModerationRecord } from './materialModerationRepository'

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
      <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="material-moderation-title" className="text-lg font-bold">Moderación de materiales</h2><p className="mt-1 text-sm text-neutral-600">Los anuncios pasan por revisión antes de publicarse. Solo para administradores.</p></div><Button variant="outline" disabled={loading} onClick={() => void load()} aria-label="Actualizar anuncios"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} />Actualizar</Button></header>
      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><AlertTriangle size={18} />No se pudo cargar o actualizar la cola. Comprueba tu acceso de administrador y que la migración esté aplicada.</div>}
      {loading ? <div role="status" className="flex items-center justify-center gap-2 py-14 text-sm text-neutral-500"><Loader2 size={18} className="animate-spin" />Cargando anuncios…</div> : records.length === 0 ? <div className="rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-10 text-center"><p className="font-semibold">No hay anuncios para revisar</p></div> : <div className="space-y-4">{records.map((record) => <article key={record.id} className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">Material</span><span className="text-xs font-semibold text-neutral-500">{record.category} · {record.province}</span><span className="rounded-full bg-neutral-100 px-2 py-1 text-xs text-neutral-600">{record.status === 'pending_review' ? 'Pendiente' : 'Publicado'}</span></div><h3 className="mt-2 text-base font-bold">{record.title}</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-neutral-700">{record.description}</p><section aria-label={`Fotos de ${record.title}`} className="mt-4"><h4 className="mb-2 text-sm font-semibold">Fotos del anuncio ({record.photoCount})</h4>{record.photos.length > 0 ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{record.photos.map((photo, index) => <a key={photo} href={photo} target="_blank" rel="noreferrer" aria-label={`Abrir foto ${index + 1} de ${record.title}`} className="block overflow-hidden rounded-lg bg-neutral-100"><img src={photo} alt={`Foto ${index + 1} de ${record.title}`} loading="lazy" className="h-32 w-full object-cover" /></a>)}</div> : <div className="flex min-h-20 items-center gap-2 rounded-lg bg-neutral-50 px-4 text-sm text-neutral-500"> <ImageOff size={18} aria-hidden="true" />{record.photoCount > 0 ? 'No se pudieron cargar las fotos. Actualiza la cola para volver a intentarlo.' : 'Este anuncio no tiene fotos.'}</div>}</section><p className="mt-3 text-xs text-neutral-500">Recibido {new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(new Date(record.created_at))}</p><div className="mt-4 flex flex-wrap gap-2">{record.status === 'pending_review' ? <><Button className="min-h-11" disabled={pendingId === record.id} onClick={() => void moderate(record, 'approve')}><Check size={16} className="mr-2" />Aprobar</Button><Button variant="outline" className="min-h-11 text-red-700" disabled={pendingId === record.id} onClick={() => requestReason(record, 'reject')}><X size={16} className="mr-2" />Rechazar</Button></> : <Button variant="outline" className="min-h-11 text-amber-800" disabled={pendingId === record.id} onClick={() => requestReason(record, 'pause')}>Pausar anuncio</Button>}</div></article>)}</div>}
      <p className="text-xs text-neutral-500">Precio y disponibilidad son datos declarados por el vendedor, no una reserva ni garantía de inventario. La bitácora conserva cada decisión.</p>
      <ModerationReasonDialog action={reasonRequest?.action ?? null} itemType="anuncio de material" itemTitle={reasonRequest?.record.title ?? ''} reason={reason} isProcessing={Boolean(reasonRequest && pendingId === reasonRequest.record.id)} onReasonChange={setReason} onCancel={() => { setReasonRequest(null); setReason('') }} onConfirm={confirmReason} />
    </section>
  )
}
