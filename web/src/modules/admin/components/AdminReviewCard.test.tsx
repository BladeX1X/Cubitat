import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AdminReviewCard } from './AdminReviewCard'

describe('AdminReviewCard', () => {
  it('renders shared type, status, metadata, content and actions', () => {
    render(
      <AdminReviewCard
        title="Servicio de prueba"
        kind="Profesional · Plomería"
        status="Pendiente"
        location="La Habana"
        receivedAt="Recibido hoy"
        headerAction={<button type="button">Ver documentos</button>}
        actions={<button type="button">Aprobar</button>}
      >
        <p>Descripción del anuncio</p>
      </AdminReviewCard>,
    )

    expect(screen.getByRole('heading', { name: 'Servicio de prueba' })).toBeInTheDocument()
    expect(screen.getByText('Profesional · Plomería')).toBeInTheDocument()
    expect(screen.getByText('Pendiente')).toBeInTheDocument()
    expect(screen.getByText('La Habana · Recibido hoy')).toBeInTheDocument()
    expect(screen.getByText('Descripción del anuncio')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ver documentos' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Aprobar' })).toBeInTheDocument()
  })
})
