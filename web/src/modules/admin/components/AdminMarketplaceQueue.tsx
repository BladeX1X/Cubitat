import { useMemo, useState, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { Button } from '../../../shared/ui/button'
import { Input } from '../../../shared/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../shared/ui/select'

export type MarketplaceQueueItem = {
  title: string
  category: string
  description: string
  province: string
  status: string
  createdAt: string
  searchDetails?: string
}

type Props<T extends MarketplaceQueueItem> = {
  records: T[]
  itemLabel: string
  categoryLabels: Record<string, string>
  children: (filteredRecords: T[]) => ReactNode
}

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todas' },
  { value: 'pending_review', label: 'Pendientes' },
  { value: 'published', label: 'Publicadas' },
] as const

export function AdminMarketplaceQueue<T extends MarketplaceQueueItem>({ records, itemLabel, categoryLabels, children }: Props<T>) {
  const [status, setStatus] = useState<string>('pending_review')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [province, setProvince] = useState('all')
  const [createdAfter, setCreatedAfter] = useState('')
  const [createdBefore, setCreatedBefore] = useState('')

  const categories = useMemo(() => Array.from(new Set(records.map((record) => record.category))).sort(), [records])
  const provinces = useMemo(() => Array.from(new Set(records.map((record) => record.province).filter(Boolean))).sort(), [records])
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    return records.filter((record) => {
      const createdDate = record.createdAt.slice(0, 10)
      return (status === 'all' || record.status === status)
        && (category === 'all' || record.category === category)
        && (province === 'all' || record.province === province)
        && (!createdAfter || createdDate >= createdAfter)
        && (!createdBefore || createdDate <= createdBefore)
        && (!normalizedQuery || [record.title, record.category, record.description, record.province, record.searchDetails ?? '']
          .join(' ').toLocaleLowerCase().includes(normalizedQuery))
    })
  }, [records, status, query, category, province, createdAfter, createdBefore])

  const activeFilters = [query.trim(), category !== 'all', province !== 'all', createdAfter, createdBefore]
    .filter(Boolean).length
  const invalidDateRange = Boolean(createdAfter && createdBefore && createdAfter > createdBefore)

  function clearFilters() {
    setStatus('pending_review')
    setQuery('')
    setCategory('all')
    setProvince('all')
    setCreatedAfter('')
    setCreatedBefore('')
  }

  return (
    <>
      <section aria-label={`Filtros de ${itemLabel}`} className="space-y-4 rounded-2xl border border-neutral-100 bg-white p-4 shadow-[0_4px_14px_rgba(10,31,28,0.04)]">
        <div className="flex flex-wrap gap-2">
          {STATUS_OPTIONS.map((option) => {
            const count = option.value === 'all' ? records.length : records.filter((record) => record.status === option.value).length
            return <button key={option.value} type="button" aria-pressed={status === option.value} onClick={() => setStatus(option.value)} className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${status === option.value ? 'bg-[#035f53] text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'}`}>
              {option.label} ({count})
            </button>
          })}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <label className="space-y-1.5 sm:col-span-2 xl:col-span-2">
            <span className="text-xs font-semibold text-neutral-700">Título, texto o ubicación</span>
            <span className="relative block"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-neutral-400" aria-hidden="true" /><Input type="search" maxLength={100} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ej. plomería en Holguín" className="pl-9" aria-label="Buscar por título, texto o ubicación" /></span>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-neutral-700">Categoría</span>
            <Select value={category} onValueChange={setCategory}><SelectTrigger aria-label="Filtrar por categoría"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas las categorías</SelectItem>{categories.map((value) => <SelectItem key={value} value={value}>{categoryLabels[value] ?? value}</SelectItem>)}</SelectContent></Select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-neutral-700">Provincia</span>
            <Select value={province} onValueChange={setProvince}><SelectTrigger aria-label="Filtrar por provincia"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas las provincias</SelectItem>{provinces.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select>
          </label>
          <label className="space-y-1.5"><span className="text-xs font-semibold text-neutral-700">Desde</span><Input type="date" value={createdAfter} onChange={(event) => setCreatedAfter(event.target.value)} aria-label="Fecha inicial" /></label>
          <label className="space-y-1.5"><span className="text-xs font-semibold text-neutral-700">Hasta</span><Input type="date" value={createdBefore} onChange={(event) => setCreatedBefore(event.target.value)} aria-label="Fecha final" /></label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="ghost" onClick={clearFilters} disabled={activeFilters === 0 && status === 'pending_review'}>Limpiar</Button>
          {activeFilters > 0 && <span className="text-xs text-neutral-500">{activeFilters} filtro(s) aplicado(s)</span>}
          {invalidDateRange && <span role="alert" className="text-xs text-red-700">La fecha inicial debe ser anterior o igual a la fecha final.</span>}
          <span className="text-xs text-neutral-500">Los filtros se aplican al instante sobre los últimos {records.length} registros cargados.</span>
        </div>
        <p className="text-xs text-neutral-500" aria-live="polite">Mostrando <span className="font-bold text-neutral-800">{invalidDateRange ? 0 : filtered.length}</span> de <span className="font-bold text-neutral-800">{records.length}</span> {itemLabel} cargados.</p>
      </section>
      {children(invalidDateRange ? [] : filtered)}
    </>
  )
}
