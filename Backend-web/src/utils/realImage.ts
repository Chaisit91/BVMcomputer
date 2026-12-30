import { fromBuffer as detectFileType } from 'file-type'
import { ValidationError } from '../lib/errors'

const IMAGE_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/heic': 'heic',
  'image/heif': 'heif',
}

/**
 * What an uploaded picture really is, read from its bytes: the name and type the browser sends can say anything.
 * Use the returned extension and type for storage, never the client's.
 */
export async function realImage(file: { buffer: Buffer }): Promise<{ ext: string; mime: string }> {
  const detected = await detectFileType(file.buffer)
  const ext = detected && IMAGE_EXT[detected.mime]
  if (!detected || !ext) throw new ValidationError('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ (JPG, PNG, WebP, GIF, HEIC)')
  return { ext, mime: detected.mime }
}
