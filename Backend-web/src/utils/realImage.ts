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

// JPEG, PNG, GIF, WebP, PDF, then AVIF/HEIC ("ftyp" after four bytes).
const KNOWN_STARTS = ['ffd8ff', '89504e47', '47494638', '52494646', '25504446'].map((hex) => Buffer.from(hex, 'hex'))

/**
 * file-type, asked only about files that start like something we accept: its parsers for other formats have hung the
 * whole server on a tiny crafted file (CVE-2026-31808).
 */
export async function sniff(buffer: Buffer) {
  const known = KNOWN_STARTS.some((start) => buffer.subarray(0, start.length).equals(start)) || buffer.toString('latin1', 4, 8) === 'ftyp'
  return known ? detectFileType(buffer) : undefined
}

/**
 * What an uploaded picture really is, read from its bytes: the name and type the browser sends can say anything.
 * Use the returned extension and type for storage, never the client's.
 */
export async function realImage(file: { buffer: Buffer }): Promise<{ ext: string; mime: string }> {
  const detected = await sniff(file.buffer)
  const ext = detected && IMAGE_EXT[detected.mime]
  if (!detected || !ext) throw new ValidationError('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ (JPG, PNG, WebP, GIF, HEIC)')
  return { ext, mime: detected.mime }
}
