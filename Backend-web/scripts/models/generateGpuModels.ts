import 'dotenv/config'
import { execFile } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { promisify } from 'util'
import { prisma } from '../../src/lib/prisma'
import { lookMaterials, type LookMaterials } from '../../src/modules/model-look/modelLook'
import { productForm } from './productFormCache'
import { productCatalogRepository } from '../../src/modules/product-catalog/product-catalog.repository'
import { createClient } from '@supabase/supabase-js'
import { uploadImage } from '../../src/utils/uploadImage'

const GENERATED_NAME = 'gpu-generated.web.glb'

// Delete replaced model files from the images bucket (best effort).
async function removeStored(urls: string[]) {
  const marker = '/storage/v1/object/public/images/'
  const paths = urls.map((u) => u.split(marker)[1]).filter((p): p is string => !!p)
  if (!paths.length || !process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return
  const { error } = await createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY).storage.from('images').remove(paths)
  if (error) console.log(`  (could not delete old files: ${error.message})`)
}

// npm run models:gpu -- [--preview <dir>] [--apply] [--limit N] [--ids a,b] [--force]
//
// Builds a 3D model for every graphics card that has none of its own, in Blender
// (scripts/models/gen_gpu.py): the card's real size from its "Dimension" spec, fans
// by size/name, its ports, power socket and GPU name, in the colours read from its
// photo (Product.modelLook — run `npm run models:looks` first for cards without one).
//   --preview <dir>  also renders a PNG per card into <dir> (nothing is uploaded)
//   --apply          uploads each .glb and adds it as the product's model (…-web.glb)
//   --force          also cards that already have a model of their own
// Without --apply nothing is written. Each run with --apply logs the new model rows to
// prisma/backups/gpu-models-<time>.json, so a batch can be removed again.

const run = promisify(execFile)
const BLENDER = process.env.BLENDER_PATH || 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const GENERATOR = path.join(__dirname, 'gen_gpu.py')
const BATCH = 20

const arg = (name: string) => {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

interface Job {
  id: string
  name: string
  out: string
  preview?: string
  length: number
  height: number
  thickness: number
  fans: number
  hdmi: number
  dp: number
  power: string
  label: string
  brand: string
  materials: LookMaterials
  labelColor: string
  rgb_strip: boolean
  fan_rgb: boolean
  rgb_logo: boolean
  backplate: boolean
}

const spec = (sheet: { label: string; value: string }[] | undefined, label: RegExp) =>
  sheet?.find((r) => label.test(r.label))?.value ?? ''

/** "357.6 x 149.3 x 76 mm" → metres, longest first, sanity-clamped; null when unreadable. */
function dimensions(text: string) {
  const mm = (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number).filter((n) => n >= 10 && n <= 450)
  if (mm.length < 3) return null
  const [l, h, t] = mm.slice(0, 3)
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)) / 1000
  return { length: clamp(l, 150, 400), height: clamp(h, 100, 165), thickness: clamp(t, 30, 90) }
}

/** Fans from the name first (TWIN/TRIPLE/WATERFORCE…), else from the card's length. */
function fanCount(name: string, length: number) {
  const n = name.toUpperCase()
  if (/WATERFORCE|WATER ?BLOCK|\bWB\b|HYDRO|LIQUID/.test(n)) return 0
  if (/TRIPLE|TRIO|\b3X\b|\bX3\b|3 ?FAN/.test(n)) return 3
  if (/TWIN|DUAL|\b2X\b|\bX2\b|2 ?FAN/.test(n)) return 2
  if (/SINGLE|\bITX\b|1 ?FAN/.test(n)) return 1
  return length < 0.2 ? 1 : length <= 0.285 ? 2 : 3
}

const count = (text: string) => {
  const m = text.match(/(\d+)\s*x/i)
  return m ? Math.min(4, Number(m[1])) : text ? 1 : 0
}

/** "1 x 16-pin" → "16-pin", "2 x 8-pin" → "2x8-pin", "1 x 8-pin" → "8-pin". */
function powerKind(text: string) {
  if (/16-?pin|12v-?2x6|12vhpwr/.test(text)) return '16-pin'
  const several = text.match(/(\d)\s*x\s*8-?pin/)
  if (several && several[1] !== '1') return `${several[1]}x8-pin`
  return /8-?pin/.test(text) ? '8-pin' : ''
}

/** "GeForce® RTX 5080" → "GEFORCE RTX 5080". */
const label = (model: string, fallback: string) =>
  (model || fallback).replace(/[®™]/g, '').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 28)

function contrastLabel(hex: string) {
  const v = parseInt(hex.slice(1), 16)
  const lum = (0.2126 * ((v >> 16) & 255) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255)) / 255
  return lum > 0.55 ? '#1f2937' : '#e5e7eb'
}

async function buildJobs(dir: string, previewDir?: string): Promise<Job[]> {
  const force = process.argv.includes('--force')
  const ids = arg('--ids')?.split(',').map((s) => s.trim()).filter(Boolean)
  const limit = Number(arg('--limit')) || undefined
  const products = await prisma.product.findMany({
    where: {
      category: 'gpu',
      status: 'active',
      ...(ids ? { id: { in: ids } } : {}),
      ...(force || ids ? {} : { modelAssets: { none: {} } }),
    },
    select: {
      id: true, name: true, modelLook: true,
      images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 3, select: { url: true } },
    },
    orderBy: { id: 'asc' },
    take: limit,
  })

  const jobs: Job[] = []
  for (const p of products) {
    const detail = (await productCatalogRepository.getOne('gpu', p.id)) as
      | { brand?: string; specSheet?: { label: string; value: string }[] }
      | null
    const sheet = detail?.specSheet
    const size = dimensions(spec(sheet, /^dimension/i)) ?? { length: 0.27, height: 0.12, thickness: 0.05 }
    const materials = lookMaterials(p.modelLook) ?? {}
    const shroud = materials.GPU_White_Plastic?.color ?? '#2a2c30'
    const power = spec(sheet, /power connector/i).toLowerCase()
    // what the photos show: RGB strip / fan rings / glowing logo, a backplate
    const form = await productForm(p, 'gpu')
    jobs.push({
      id: p.id,
      name: p.name,
      out: path.join(dir, `${p.id}.glb`),
      preview: previewDir ? path.join(previewDir, `${p.id}.png`) : undefined,
      ...size,
      fans: fanCount(p.name, size.length),
      hdmi: count(spec(sheet, /hdmi/i)),
      dp: count(spec(sheet, /display ?port/i)),
      power: powerKind(power),
      label: label(spec(sheet, /gpu model/i), ''),
      brand: (detail?.brand ?? '').trim(),
      materials,
      labelColor: contrastLabel(shroud),
      rgb_strip: form?.rgb_strip === 'true', fan_rgb: form?.fan_rgb === 'true', rgb_logo: form?.rgb_logo === 'true',
      backplate: form ? form.backplate !== 'false' : true,
    })
  }
  return jobs
}

async function main() {
  const apply = process.argv.includes('--apply')
  const previewDir = arg('--preview')
  if (previewDir) fs.mkdirSync(previewDir, { recursive: true })
  if (!fs.existsSync(BLENDER)) throw new Error(`Blender not found at ${BLENDER} (set BLENDER_PATH)`)

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gpu-models-'))
  const jobs = await buildJobs(dir, previewDir)
  console.log(`${jobs.length} card(s) to build${apply ? ' and upload' : ' (dry run)'}`)

  const created: { productId: string; assetId: string; url: string }[] = []
  const logFile = path.join(__dirname, '..', '..', 'prisma', 'backups', `gpu-models-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  let built = 0, failed = 0

  for (let i = 0; i < jobs.length; i += BATCH) {
    const batch = jobs.slice(i, i + BATCH)
    const jobsFile = path.join(dir, `jobs-${i}.json`)
    fs.writeFileSync(jobsFile, JSON.stringify(batch))
    const { stdout } = await run(
      BLENDER,
      ['-b', '--factory-startup', '--python', GENERATOR, '--', jobsFile, ...(previewDir ? ['--preview'] : [])],
      { maxBuffer: 64 * 1024 * 1024, timeout: 30 * 60_000 },
    )
    for (const job of batch) {
      const ok = stdout.includes(`BUILT ${job.id}`) && fs.existsSync(job.out)
      if (!ok) {
        failed++
        const why = stdout.split('\n').find((l) => l.startsWith(`FAILED ${job.id}`)) ?? 'no output'
        console.log(`FAIL ${job.name.slice(0, 70)}  ${why}`)
        continue
      }
      built++
      const glb = fs.readFileSync(job.out)
      const summary = `${(job.length * 1000).toFixed(0)}x${(job.height * 1000).toFixed(0)}x${(job.thickness * 1000).toFixed(0)}mm ${job.fans} fan(s) ${(glb.length / 1024).toFixed(0)} KB`
      if (!apply) {
        console.log(`ok   ${summary}  ${job.name.slice(0, 60)}`)
        continue
      }
      const url = await uploadImage(`product-model-assets/${job.id}-${Date.now()}-web.glb`, glb, 'model/gltf-binary')
      const asset = await prisma.productModelAsset.create({
        data: { productId: job.id, url, fileName: GENERATED_NAME, contentType: 'model/gltf-binary', fileSizeBytes: glb.length },
      })
      created.push({ productId: job.id, assetId: asset.id, url })
      // A re-run replaces the model this script made before (never an uploaded one).
      const old = await prisma.productModelAsset.findMany({
        where: { productId: job.id, fileName: GENERATED_NAME, id: { not: asset.id } },
        select: { id: true, url: true },
      })
      if (old.length) {
        await prisma.productModelAsset.deleteMany({ where: { id: { in: old.map((o) => o.id) } } })
        await removeStored(old.map((o) => o.url))
      }
      fs.mkdirSync(path.dirname(logFile), { recursive: true })
      fs.writeFileSync(logFile, JSON.stringify(created, null, 1))
      // The look's colours now belong to this card's own model (same material names).
      const look = await prisma.product.findUnique({ where: { id: job.id }, select: { modelLook: true } })
      if (look?.modelLook && typeof look.modelLook === 'object') {
        await prisma.product.update({ where: { id: job.id }, data: { modelLook: { ...(look.modelLook as object), modelUrl: url } } })
      }
      console.log(`ok   ${summary}  ${job.name.slice(0, 60)}`)
    }
    console.log(`… ${Math.min(i + BATCH, jobs.length)}/${jobs.length}`)
  }

  fs.rmSync(dir, { recursive: true, force: true })
  console.log(`done: ${built} built, ${failed} failed${apply ? `, ${created.length} uploaded (log: ${path.relative(process.cwd(), logFile)})` : ''}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
