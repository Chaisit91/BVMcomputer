import crypto from 'crypto'
import { createClient } from '@supabase/supabase-js'
import type { NextFunction, Request, Response } from 'express'

// Payment slips and attachments are kept in a bucket nobody can read by address. The database holds a reference,
// `private:<key>:<mac>`, and every JSON answer turns references into links that expire. Who may see a reference is
// decided by the route that returns it, so nothing else has to change.
export const PRIVATE_BUCKET = 'private-files'
const PREFIX = 'private:'
const LINK_HOURS = 6

const mac = (text: string) => crypto.createHmac('sha256', `${process.env.JWT_SECRET ?? ''}:files`).update(text).digest('hex').slice(0, 32)
const same = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))

export function storage() {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) throw new Error('SUPABASE_URL / SUPABASE_SECRET_KEY is not set')
  return createClient(SUPABASE_URL, SUPABASE_SECRET_KEY).storage
}

/** Signed, so text a visitor typed can never be turned into a link to someone's file. */
export const privateRef = (key: string) => `${PREFIX}${key}:${mac(key)}`

export function keyOfRef(value: string): string | null {
  const match = /^private:([A-Za-z0-9_./-]+):([0-9a-f]{32})$/.exec(value)
  return match && same(match[2], mac(match[1])) ? match[1] : null
}

let bucketReady: Promise<unknown> | undefined

export async function uploadPrivate(key: string, file: Buffer, contentType: string) {
  // Fails harmlessly when the bucket is already there.
  await (bucketReady ??= storage().createBucket(PRIVATE_BUCKET, { public: false }))
  const { error } = await storage().from(PRIVATE_BUCKET).upload(key, file, { contentType, upsert: true })
  if (error) throw error
  return privateRef(key)
}

export function linkFor(key: string, base: string, now = Date.now()) {
  // Whole hours, so the same file keeps one address for a while and the browser can cache it.
  const expires = (Math.floor(now / 3_600_000) + LINK_HOURS) * 3600
  return `${base}/api/public/files/${expires}.${mac(`${key}|${expires}`)}/${key}`
}

export function validLink(token: string, key: string) {
  const [expires, signature] = token.split('.')
  return Number(expires) * 1000 > Date.now() && same(signature ?? '', mac(`${key}|${expires}`))
}

/** Turns every file reference in a JSON answer into a link. */
export function linkPrivateFiles(req: Request, res: Response, next: NextFunction) {
  const json = res.json.bind(res)
  res.json = (body: unknown) => {
    const text = JSON.stringify(body)
    if (!text?.includes(`"${PREFIX}`)) return json(body)
    const base = process.env.PUBLIC_API_URL || `${req.protocol}://${req.get('host')}`
    return json(
      JSON.parse(text, (_key, value) => {
        const key = typeof value === 'string' && value.startsWith(PREFIX) ? keyOfRef(value) : null
        return key ? linkFor(key, base) : value
      }),
    )
  }
  next()
}
