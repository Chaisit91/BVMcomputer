import { keyOfRef, PRIVATE_BUCKET } from './privateFiles'
import { createClient } from '@supabase/supabase-js'
import { ValidationError } from '../lib/errors'

const BUCKET = 'images'

// Keys are built from route ids: without this, an id like "../payment-slips/x" would write into another folder.
const SAFE_KEY = /^([A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.[A-Za-z0-9]+$/

/** The extension of an uploaded file's own name, when it is a plain one; it goes into the storage key. */
export const safeExtension = (fileName: string) => /\.([A-Za-z0-9]{1,10})$/.exec(fileName)?.[1].toLowerCase() ?? 'bin'

// Built lazily, not at module load — @supabase/supabase-js throws synchronously
// if the key is empty, which would crash the whole server at startup (this
// module gets imported even on routes that never call uploadImage) rather
// than failing only when someone actually tries to upload.
function getClient() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) {
    throw new Error('SUPABASE_URL / SUPABASE_SECRET_KEY is not set — image uploads are unavailable until it is.')
  }
  return createClient(url, key)
}

export async function uploadImage(path: string, file: Buffer, contentType: string) {
  if (!SAFE_KEY.test(path)) throw new ValidationError('ชื่อที่เก็บไฟล์ไม่ถูกต้อง')
  const supabase = getClient()
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType, upsert: true })
  if (error) throw error

  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

/**
 * Deletes files this server stored, once nothing points at them: their public address would otherwise keep working.
 * Never throws — the change that made them unused has already happened. Other addresses (Google pictures) are skipped.
 */
export async function removeUploaded(...urls: (string | null | undefined)[]) {
  const prefix = `/storage/v1/object/public/${BUCKET}/`
  const open = urls.flatMap((url) => (url?.includes(prefix) ? [decodeURIComponent(url.slice(url.indexOf(prefix) + prefix.length))] : []))
  const closed = urls.flatMap((url) => (url && keyOfRef(url)) || [])
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return
  for (const [bucket, keys] of [[BUCKET, open], [PRIVATE_BUCKET, closed]] as const) {
    if (!keys.length) continue
    try {
      const { error } = await getClient().storage.from(bucket).remove(keys)
      if (error) console.warn('[uploads] could not remove', keys, error.message)
    } catch (error) {
      console.warn('[uploads] could not remove', keys, error)
    }
  }
}
