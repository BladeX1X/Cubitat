import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '../../shared/ui/button'
import { Checkbox } from '../../shared/ui/checkbox'

type AccountListingDeleteDialogProps = {
  listingTitle: string
  listingKind: 'servicio' | 'anuncio de material'
  deleting: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function AccountListingDeleteDialog({ listingTitle, listingKind, deleting, onCancel, onConfirm }: AccountListingDeleteDialogProps) {
  const [acknowledged, setAcknowledged] = useState(false)
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { setAcknowledged(false) }, [listingTitle])
  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    cancelButtonRef.current?.focus()
    return () => { if (previouslyFocused?.isConnected) previouslyFocused.focus() }
  }, [])

  if (typeof document === 'undefined') return null
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-neutral-950/45 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) onCancel() }}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="account-listing-delete-title" aria-describedby="account-listing-delete-description" className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6" onKeyDown={(event) => {
        if (event.key === 'Escape' && !deleting) { event.preventDefault(); onCancel(); return }
        if (event.key === 'Tab') {
          const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)'))
          const first = controls[0]
          const last = controls.at(-1)
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
        }
      }}>
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-700"><Trash2 className="h-5 w-5" /></span>
          <div className="min-w-0">
            <h2 id="account-listing-delete-title" className="text-lg font-bold text-neutral-950">¿Eliminar {listingKind}?</h2>
            <p id="account-listing-delete-description" className="mt-1 break-words text-sm leading-6 text-neutral-600">Vas a eliminar <span className="font-semibold text-neutral-900">{listingTitle}</span>.</p>
          </div>
        </div>
        <ul className="mt-5 space-y-2 rounded-xl border border-red-100 bg-red-50/70 p-4 text-sm text-red-900">
          <li>Dejará de aparecer públicamente y en tus anuncios.</li>
          <li>Se eliminarán sus fotos, consultas e historial asociado; no podrás recuperarlo.</li>
        </ul>
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-neutral-200 p-3 text-sm text-neutral-800">
          <Checkbox checked={acknowledged} onCheckedChange={(checked) => setAcknowledged(checked === true)} disabled={deleting} className="mt-0.5 h-5 w-5" />
          <span>Entiendo que esta acción no se puede deshacer.</span>
        </label>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button ref={cancelButtonRef} type="button" variant="outline" className="min-h-11 rounded-xl" disabled={deleting} onClick={onCancel}>Cancelar</Button>
          <Button type="button" className="min-h-11 rounded-xl bg-red-700 text-white hover:bg-red-800 disabled:bg-red-300" disabled={!acknowledged || deleting} onClick={onConfirm}>
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            {deleting ? 'Eliminando…' : 'Confirmar eliminación'}
          </Button>
        </div>
      </section>
    </div>,
    document.body,
  )
}
