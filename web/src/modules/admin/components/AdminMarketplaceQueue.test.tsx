import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AdminMarketplaceQueue, type MarketplaceQueueItem } from './AdminMarketplaceQueue'

const records: Array<MarketplaceQueueItem & { id: string }> = [
  { id: '1', title: 'Plomería en Holguín', category: 'plomeria', description: 'Reparación de tuberías', province: 'Holguín', status: 'pending_review', createdAt: '2026-12-02T10:00:00Z', searchDetails: 'Gibara' },
  { id: '2', title: 'Pintura en La Habana', category: 'pintura', description: 'Pintura residencial', province: 'La Habana', status: 'published', createdAt: '2026-11-28T10:00:00Z' },
]

describe('AdminMarketplaceQueue', () => {
  it('filters by status, free text and date and can reset the filters', () => {
    render(<AdminMarketplaceQueue records={records} itemLabel="anuncios" categoryLabels={{ plomeria: 'Plomería', pintura: 'Pintura' }}>
      {(filtered) => <ul>{filtered.map((record) => <li key={record.title}>{record.title}</li>)}</ul>}
    </AdminMarketplaceQueue>)

    expect(screen.getByText('Plomería en Holguín')).toBeInTheDocument()
    expect(screen.queryByText('Pintura en La Habana')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Todas (2)' }))
    expect(screen.getByText('Pintura en La Habana')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar por título, texto o ubicación' }), { target: { value: 'Gibara' } })
    expect(screen.getByText('Plomería en Holguín')).toBeInTheDocument()
    expect(screen.queryByText('Pintura en La Habana')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar' }))
    expect(screen.getByText('Plomería en Holguín')).toBeInTheDocument()
    expect(screen.queryByText('Pintura en La Habana')).not.toBeInTheDocument()
  })

  it('reports an invalid date range without showing results', () => {
    render(<AdminMarketplaceQueue records={records} itemLabel="perfiles" categoryLabels={{}}>
      {(filtered) => <span>{filtered.length} visibles</span>}
    </AdminMarketplaceQueue>)
    fireEvent.change(screen.getByLabelText('Fecha inicial'), { target: { value: '2026-12-03' } })
    fireEvent.change(screen.getByLabelText('Fecha final'), { target: { value: '2026-12-01' } })
    expect(screen.getByRole('alert')).toHaveTextContent('La fecha inicial debe ser anterior')
    expect(screen.getByText('0 visibles')).toBeInTheDocument()
  })
})
