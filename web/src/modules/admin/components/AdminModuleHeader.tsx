import { RefreshCw } from 'lucide-react'
import { Button } from '../../../shared/ui/button'

type Props = {
  title: string
  titleId?: string
  description: string
  onRefresh: () => void
  refreshing?: boolean
  refreshLabel?: string
}

export function AdminModuleHeader({ title, titleId, description, onRefresh, refreshing = false, refreshLabel = 'Actualizar' }: Props) {
  return (
    <header className="flex flex-col gap-3 rounded-2xl border border-neutral-100 bg-white p-4 shadow-[0_4px_14px_rgba(10,31,28,0.04)] sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.18em] text-[#035f53]">Revisión administrativa</p>
        <h2 id={titleId} className="mt-1 text-xl font-bold tracking-tight text-neutral-900">{title}</h2>
        <p className="mt-1 text-sm text-neutral-600">{description}</p>
      </div>
      <Button type="button" variant="outline" onClick={onRefresh} disabled={refreshing} aria-label={refreshLabel} className="min-h-11 shrink-0">
        <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />{refreshLabel}
      </Button>
    </header>
  )
}
