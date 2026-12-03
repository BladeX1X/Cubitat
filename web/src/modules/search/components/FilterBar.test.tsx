import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { FilterBar } from './FilterBar'
import type { SearchFilters } from '../types'

vi.mock('../../../shared/config/features', () => ({ PHASE_TWO_ENABLED: true }))

const mockFilters: SearchFilters = {
  query: 'La Habana',
  operations: ['venta'],
  propertyType: 'casa',
  zoneId: 'playa',
}

describe('FilterBar', () => {
  it('debería renderizar los filtros activos en los chips', () => {
    render(
      <FilterBar
        filters={mockFilters}
        isSticky={false}
        onClearFilters={vi.fn()}
        onChangeFilters={vi.fn()}
        totalResults={5}
      />
    )

    expect(screen.getByText('Venta')).toBeInTheDocument()
    expect(screen.getByText('Casas')).toBeInTheDocument()
    expect(screen.getByDisplayValue('La Habana')).toBeInTheDocument()
  })

  it('debería aplicar la clase is-sticky cuando isSticky={true}', () => {
    const { container } = render(
      <FilterBar
        filters={mockFilters}
        isSticky={true}
        onClearFilters={vi.fn()}
        onChangeFilters={vi.fn()}
        totalResults={5}
      />
    )

    const toolbar = container.querySelector('.results-toolbar-full')
    expect(toolbar).toHaveClass('is-sticky')
    expect(toolbar).toHaveClass('catalog-filter-frame')
  })

  it('debería llamar a onClearFilters al hacer clic en Limpiar filtros', () => {
    const handleClearFilters = vi.fn()
    render(
      <FilterBar
        filters={mockFilters}
        isSticky={false}
        onClearFilters={handleClearFilters}
        onChangeFilters={vi.fn()}
        totalResults={5}
      />
    )

    // Clic en Filtros para abrir el popover
    const filtersButton = screen.getByRole('button', { name: /filtros/i })
    fireEvent.click(filtersButton)

    const clearButton = screen.getByText(/limpiar filtros/i)
    fireEvent.click(clearButton)

    expect(handleClearFilters).toHaveBeenCalledTimes(1)
  })

  it('debería permitir ingresar y aplicar un rango de precios personalizado', () => {
    const handleFiltersChange = vi.fn()
    render(
      <FilterBar
        filters={mockFilters}
        isSticky={false}
        onClearFilters={vi.fn()}
        onChangeFilters={handleFiltersChange}
        totalResults={5}
      />
    )

    // Clic en Precio para abrir el popover
    const priceButton = screen.getByRole('button', { name: /precio/i })
    fireEvent.click(priceButton)

    // Escribir en Mínimo y Máximo
    const minInput = screen.getByPlaceholderText(/mínimo/i)
    const maxInput = screen.getByPlaceholderText(/máximo/i)
    fireEvent.change(minInput, { target: { value: '25000' } })
    fireEvent.change(maxInput, { target: { value: '75000' } })

    // Click en Aplicar rango
    const applyButton = screen.getByRole('button', { name: /aplicar rango/i })
    fireEvent.click(applyButton)

    expect(handleFiltersChange).toHaveBeenCalledWith({
      ...mockFilters,
      priceRange: '25000-75000'
    })
  })

  it('permite activar Solo verificados desde los filtros móviles', async () => {
    const originalMatchMedia = window.matchMedia
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === '(max-width: 640px)',
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })

    try {
      const handleFiltersChange = vi.fn()
      render(
        <FilterBar
          filters={mockFilters}
          isSticky={false}
          onClearFilters={vi.fn()}
          onChangeFilters={handleFiltersChange}
          totalResults={2}
        />,
      )

      fireEvent.click(screen.getByRole('button', { name: /filtros/i }))
      const dialog = await screen.findByRole('dialog', { name: 'Filtros de búsqueda' })
      fireEvent.click(within(dialog).getByRole('button', { name: '🛡️ Solo verificados' }))

      expect(handleFiltersChange).toHaveBeenCalledWith({
        ...mockFilters,
        verifiedOnly: true,
      })
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        value: originalMatchMedia,
      })
    }
  })
})
