const MAX_PROPERTY_DESCRIPTION_LENGTH = 150
const PROPERTY_DESCRIPTION_SUFFIX = ' Contacto directo en Cubitat.'
const DEFAULT_PROPERTY_DESCRIPTION =
  'Encuentra propiedades y contacta directamente con anunciantes en Cubitat.'

export function buildPublicPropertyDescription(description: string | null | undefined): string {
  const normalized = description?.replace(/\s+/g, ' ').trim() ?? ''
  if (!normalized) return DEFAULT_PROPERTY_DESCRIPTION

  if (normalized.length <= MAX_PROPERTY_DESCRIPTION_LENGTH) {
    return `${normalized}${PROPERTY_DESCRIPTION_SUFFIX}`
  }

  const preview = normalized.slice(0, MAX_PROPERTY_DESCRIPTION_LENGTH).trimEnd()
  return `${preview}…${PROPERTY_DESCRIPTION_SUFFIX}`
}
