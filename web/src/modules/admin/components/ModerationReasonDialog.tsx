import { useEffect, useRef } from 'react'
import { AlertTriangle, PauseCircle, X } from 'lucide-react'
import { Button } from '../../../shared/ui/button'
import { MODAL_LAYER_STYLE } from '../../../shared/ui/layers'

export type ModerationReasonAction = 'reject' | 'pause'
export type ModerationReasonDialogAction = ModerationReasonAction | 'hide'

type ModerationReasonDialogProps = {
  action: ModerationReasonDialogAction | null
  itemType: string
  itemTitle: string
  reason: string
  isProcessing: boolean
  onReasonChange: (reason: string) => void
  onCancel: () => void
  onConfirm: () => void
}

const MIN_REASON_LENGTH = 5
const MAX_REASON_LENGTH = 500

export function ModerationReasonDialog({
  action,
  itemType,
  itemTitle,
  reason,
  isProcessing,
  onReasonChange,
  onCancel,
  onConfirm,
}: ModerationReasonDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = 'moderation-reason-title'
  const descriptionId = 'moderation-reason-description'
  const isValid = reason.trim().length >= MIN_REASON_LENGTH
  const actionLabel = action === 'pause' ? 'Pausar' : action === 'hide' ? 'Ocultar' : 'Rechazar'
  const heading = action === 'pause' ? `Pausar ${itemType}` : action === 'hide' ? `Ocultar ${itemType}` : `Rechazar ${itemType}`

  useEffect(() => {
    const dialog = dialogRef.current
    if (!action || !dialog) return

    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    }

    return () => {
      if (!dialog.open) return
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [action])

  if (!action) return null

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="fixed inset-0 m-0 flex h-[100dvh] w-full max-h-none max-w-none items-center justify-center overflow-y-auto border-0 bg-transparent p-4 text-left backdrop:bg-neutral-950/55 backdrop:backdrop-blur-sm"
      style={MODAL_LAYER_STYLE}
      onCancel={(event) => {
        event.preventDefault()
        if (!isProcessing) onCancel()
      }}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Cerrar diálogo"
        className="absolute inset-0 cursor-default bg-transparent"
        onClick={() => { if (!isProcessing) onCancel() }}
      />
      <section className="relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl">
        <header className="flex items-start gap-4 border-b border-neutral-100 px-5 py-5 sm:px-6">
          <span className={`mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-2xl ${action === 'pause' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'}`}>
            {action === 'pause' ? <PauseCircle aria-hidden="true" size={22} /> : <AlertTriangle aria-hidden="true" size={22} />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-bold tracking-tight text-neutral-950">{heading}</h2>
            <p id={descriptionId} className="mt-1 text-sm leading-5 text-neutral-600">
              El motivo quedará registrado con esta decisión de moderación.
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar diálogo"
            onClick={onCancel}
            disabled={isProcessing}
            className="rounded-full p-2 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007f6b] disabled:opacity-50"
          >
            <X aria-hidden="true" size={18} />
          </button>
        </header>

        <div className="space-y-5 px-5 py-5 sm:px-6">
          <div className="rounded-2xl bg-neutral-50 px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">Anuncio</p>
            <p className="mt-1 break-words text-sm font-semibold text-neutral-900">{itemTitle}</p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <label htmlFor="moderation-reason-input" className="text-sm font-semibold text-neutral-800">
                Motivo {action === 'pause' ? 'para pausar' : action === 'hide' ? 'del ocultamiento' : 'del rechazo'}
              </label>
              <span aria-live="polite" className={`text-xs tabular-nums ${reason.length > MAX_REASON_LENGTH ? 'text-red-700' : 'text-neutral-500'}`}>
                {reason.length}/{MAX_REASON_LENGTH}
              </span>
            </div>
            <textarea
              id="moderation-reason-input"
              autoFocus
              rows={4}
              maxLength={MAX_REASON_LENGTH}
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              placeholder={action === 'pause' ? 'Explica por qué se pausa este anuncio…' : action === 'hide' ? 'Explica por qué se oculta este anuncio…' : 'Explica por qué se rechaza este anuncio…'}
              className="min-h-28 w-full resize-y rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-sm leading-6 text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#007f6b] focus:ring-4 focus:ring-[#007f6b]/10"
              aria-describedby="moderation-reason-hint"
            />
            <p id="moderation-reason-hint" className={`mt-2 text-xs ${reason.trim().length > 0 && !isValid ? 'text-red-700' : 'text-neutral-500'}`}>
              {reason.trim().length > 0 && !isValid
                ? `Escribe al menos ${MIN_REASON_LENGTH} caracteres para continuar.`
                : `Mínimo ${MIN_REASON_LENGTH} caracteres. El motivo ayuda a explicar la decisión.`}
            </p>
          </div>
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-neutral-100 bg-neutral-50/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isProcessing} className="h-11 rounded-xl px-5">
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={isProcessing || !isValid}
            className={`h-11 rounded-xl px-5 text-white ${action === 'pause' ? 'bg-amber-700 hover:bg-amber-800' : 'bg-red-700 hover:bg-red-800'}`}
          >
            {actionLabel}
          </Button>
        </footer>
      </section>
    </dialog>
  )
}
