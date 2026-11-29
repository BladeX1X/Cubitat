import { supabase } from '../../../shared/lib/supabaseClient'
import { logSafeEvent, sanitizeErrorReason } from '../../../shared/lib/logger'
import { isMaterialPhotoPath, MATERIAL_PHOTO_BUCKET } from '../../materials/materialPhotos'

export type MaterialModerationRecord = {
  id: string
  title: string
  category: string
  description: string
  province: string
  status: string
  created_at: string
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
      status: row.status,
      created_at: row.created_at,
      photos: paths,
      photoCount: Array.isArray(row.photo_urls) ? row.photo_urls.length : 0,
    }]
  })
}

export async function fetchMaterialModerationQueue(): Promise<MaterialModerationRecord[]> {
  const { data, error } = await supabase.rpc('get_admin_material_moderation_queue')
  if (error) {
    logSafeEvent({ module: 'admin', action: 'load_material_moderation_queue', level: 'error', code: sanitizeErrorReason(error) })
    throw error
  }

  const records = parseQueue(data)
  const paths = Array.from(new Set(records.flatMap((record) => record.photos)))
  if (paths.length === 0) return records.map((record) => ({ ...record, photos: [] }))

  try {
    const { data: signed, error: signingError } = await supabase
      .storage.from(MATERIAL_PHOTO_BUCKET).createSignedUrls(paths, 300)
    if (signingError) throw signingError
    const signedByPath = new Map((signed ?? []).flatMap((entry) =>
      entry.path && entry.signedUrl ? [[entry.path, entry.signedUrl] as const] : [],
    ))
    return records.map((record) => ({
      ...record,
      photos: record.photos.flatMap((path) => {
        const url = signedByPath.get(path)
        return url ? [url] : []
      }),
    }))
  } catch (error) {
    logSafeEvent({ module: 'admin', action: 'sign_material_moderation_photos', level: 'warn', code: sanitizeErrorReason(error) })
    return records.map((record) => ({ ...record, photos: [] }))
  }
}
