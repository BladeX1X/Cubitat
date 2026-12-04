import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AdminModuleHeader } from './AdminModuleHeader'

describe('AdminModuleHeader', () => {
  it('uses the shared moderation heading and refresh control', () => {
    render(<AdminModuleHeader title="Moderación de materiales" description="Revisa anuncios." onRefresh={vi.fn()} />)

    expect(screen.getByText('Revisión administrativa')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Moderación de materiales' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Actualizar' })).toBeInTheDocument()
  })
})
