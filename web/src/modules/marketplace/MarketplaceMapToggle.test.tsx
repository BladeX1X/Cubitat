import { fireEvent, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { MarketplaceMapToggle } from './MarketplaceMapToggle'

describe('MarketplaceMapToggle', () => {
  it('muestra el mapa y solicita alternar su estado', () => {
    const onToggle = vi.fn()

    render(<MarketplaceMapToggle open={false} mapId="service-province-map" onToggle={onToggle} />)

    const button = screen.getByRole('button', { name: 'Mostrar mapa' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).not.toHaveAttribute('aria-controls')
    fireEvent.click(button)
    expect(onToggle).toHaveBeenCalledOnce()
  })

  it('indica que el mapa se puede ocultar cuando está abierto', () => {
    render(<MarketplaceMapToggle open mapId="materials-province-map" onToggle={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Ocultar mapa' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Ocultar mapa' })).toHaveAttribute('aria-controls', 'materials-province-map')
  })

  it('mantiene la acción flotante por encima de la navegación inferior en móvil', () => {
    const styles = readFileSync(resolve(process.cwd(), 'src/pages/marketplace/MarketplaceDirectoryMap.css'), 'utf8')

    expect(styles).toMatch(/@media \(max-width: 620px\)[\s\S]*?\.marketplace-map-floating-actions\s*\{\s*bottom:\s*calc\(90px \+ env\(safe-area-inset-bottom\)\)/)
  })
})
