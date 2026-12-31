/**
 * One-off: moves payment slips and attachments that were stored at public addresses into the private bucket.
 * Each file is copied, checked, recorded, and only then removed from the public bucket. Safe to run again.
 *   npx ts-node scripts/make-uploads-private.ts
 */
import 'dotenv/config'
import { prisma } from '../src/lib/prisma'
import { PRIVATE_BUCKET, storage, uploadPrivate } from '../src/utils/privateFiles'

const PUBLIC = '/storage/v1/object/public/images/'

async function move(url: string, record: (ref: string) => Promise<unknown>) {
  const at = url.indexOf(PUBLIC)
  if (at < 0) return false
  const key = decodeURIComponent(url.slice(at + PUBLIC.length))
  const { data, error } = await storage().from('images').download(key)
  if (error || !data) {
    console.warn('not found, left as it is:', key)
    return false
  }
  const file = Buffer.from(await data.arrayBuffer())
  const ref = await uploadPrivate(key, file, data.type)
  const copy = await storage().from(PRIVATE_BUCKET).download(key)
  if (!copy.data || copy.data.size !== file.length) throw new Error(`copy of ${key} does not match`)
  await record(ref)
  await storage().from('images').remove([key])
  return true
}

async function main() {
  let moved = 0
  const where = { startsWith: 'http' }
  for (const o of await prisma.order.findMany({ where: { paymentSlipFilename: where }, select: { id: true, paymentSlipFilename: true } })) {
    if (await move(o.paymentSlipFilename, (ref) => prisma.order.update({ where: { id: o.id }, data: { paymentSlipFilename: ref } }))) moved++
  }
  for (const a of await prisma.chatMessageAttachment.findMany({ where: { url: where }, select: { id: true, url: true } })) {
    if (await move(a.url, (ref) => prisma.chatMessageAttachment.update({ where: { id: a.id }, data: { url: ref } }))) moved++
  }
  for (const a of await prisma.announcementAttachment.findMany({ where: { url: where }, select: { id: true, url: true } })) {
    if (await move(a.url, (ref) => prisma.announcementAttachment.update({ where: { id: a.id }, data: { url: ref } }))) moved++
  }
  console.log('moved', moved, 'file(s)')
}

main().finally(() => prisma.$disconnect())
