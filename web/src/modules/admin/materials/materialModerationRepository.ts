import { supabase } from '../../../shared/lib/supabaseClient'
import { logSafeEvent, sanitizeErrorReason } from '../../../shared/lib/logger'
import { isMaterialPhotoPath, MATERIAL_PHOTO_BUCKET } from '../../materials/materialPhotos'

export type MaterialModerationRecord = {
  id: string
  title: string
  category: string
  description: string
  province: string
  municipality: string | null
  price: number | null
  currency: string
  availability: string
  status: string
  createdAt: string
  updatedAt: string
  photos: string[]
  photoCount: number
}

function parseQueue(value: unknown): MaterialModerationRecord[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return []
    const row = item as Record<string, unknown>
    if (typeof row.id !== 'string' || typeof row.title !== 'string'
      || typeof row.category !== 'string' || typeof row.description !== 'string'
      || typeof row.province !== 'string' || typeof row.status !== 'string'
      || typeof row.created_at !== 'string') return []

    const paths = Array.isArray(row.photo_urls)
      ? row.photo_urls.filter((path): path is string => typeof path === 'string'
        && isMaterialPhotoPath(path) && path.split('/')[1] === row.id).slice(0, 10)
      : []
    return [{
      id: row.id,
      title: row.title,
      category: row.category,
      description: row.description,
      province: row.province,
      municipality: typeof row.municipality === 'string' ? row.municipality : null,
      price: typeof row.price === 'number' && Number.isFinite(row.price) ? row.price : null,
      currency: typeof row.currency === 'string' ? row.currency : 'USD',
      availability: typeof row.availability === 'string' ? row.availability : 'available',
      status: row.status,
      createdAt: row.created_at,
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : row.created_at,
      photos: paths,
      photoCount: Array.isArray(row.photo_urls) ? row.photo_urls.length : 0,
    }]
  })
}

export async function fetchMaterialModerationQueue(): Promise<MaterialModerationRecord[]> {
  // The table policy restricts these rows to admins (AAL2); select only review
  // fields and never request owner identifiers or private contact channels.
  const columns = 'id, title, category, description, price, currency, province, municipality, availability, photo_urls, status, created_at, updated_at'
  const pageSize = 100
  const pendingRows: unknown[] = []
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from('material_listings')
      .select(columns)
      .eq('status', 'pending_review')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + pageSize - 1)
    if (error) {
      logSafeEvent({ module: 'admin', action: 'load_material_moderation_queue', level: 'error', code: sanitizeErrorReason(error) })
      throw error
    }
    const page = Array.isArray(data) ? data : []
    pendingRows.push(...page)
    if (page.length < pageSize) break
  }

  const { data: publishedRows, error } = await supabase.from('material_listings')
    .select(columns)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(0, pageSize - 1)
  if (error) {
    logSafeEvent({ module: 'admin', action: 'load_material_moderation_queue', level: 'error', code: sanitizeErrorReason(error) })
    throw error
  }

  const records = parseQueue([...pendingRows, ...(Array.isArray(publishedRows) ? publishedRows : [])])
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id))
  const paths = Array.from(new Set(records.flatMap((record) => record.photos)))
  if (paths.length === 0) return records.map((record) => ({ ...record, photos: [] }))

  const signedByPath = new Map<string, string>()
  for (let offset = 0; offset < paths.length; offset += 100) {
    try {
      const { data: signed, error: signingError } = await supabase
        .storage.from(MATERIAL_PHOTO_BUCKET).createSignedUrls(paths.slice(offset, offset + 100), 300)
      if (signingError) throw signingError
      for (const entry of signed ?? []) if (entry.path && entry.signedUrl) signedByPath.set(entry.path, entry.signedUrl)
    } catch (error) {
      logSafeEvent({ module: 'admin', action: 'sign_material_moderation_photos', level: 'warn', code: sanitizeErrorReason(error) })
    }
  }
  return records.map((record) => ({ ...record, photos: record.photos.flatMap((path) => {
    const url = signedByPath.get(path)
    return url ? [url] : []
  }) }))
}
