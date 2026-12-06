import { describe, expect, it } from 'vitest'
import { buildPublicPropertyDescription } from './seo'

describe('buildPublicPropertyDescription', () => {
  it('normalizes whitespace and adds direct-contact context', () => {
    expect(buildPublicPropertyDescription('  Casa amplia\ncon patio y terraza.  '))
      .toBe('Casa amplia con patio y terraza. Contacto directo en Cubitat.')
  })

  it('limits long listing descriptions before adding the suffix', () => {
    const result = buildPublicPropertyDescription('Casa '.repeat(50))

    expect(result).toBe(`${'Casa '.repeat(30).trimEnd()}… Contacto directo en Cubitat.`)
  })

  it('uses a neutral fallback when the listing has no description', () => {
    expect(buildPublicPropertyDescription('   '))
      .toBe('Encuentra propiedades y contacta directamente con anunciantes en Cubitat.')
  })
})
