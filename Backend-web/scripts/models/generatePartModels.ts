import 'dotenv/config'
import { execFile } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { promisify } from 'util'
import { createClient } from '@supabase/supabase-js'
import type { CatalogCategory } from '../../generated/prisma'
import { prisma } from '../../src/lib/prisma'
import { lookMaterials } from '../../src/modules/model-look/modelLook'
import { hasForm, type ProductForm } from '../../src/modules/model-look/productForm'
import { productForm } from './productFormCache'
import { caseShape } from './caseShapes'
import { productCatalogRepository } from '../../src/modules/product-catalog/product-catalog.repository'
import { uploadImage } from '../../src/utils/uploadImage'

// npm run models:parts -- --category <cpu|motherboard|ram|storage|psu|case|liquid_cooler|air_cooler>
//                          [--preview <dir>] [--apply] [--limit N] [--ids a,b] [--force]
//
// Builds a 3D model for every product of the category that has none of its own, in
// Blender (scripts/models/gen_parts.py), from its specs and name: a board's form factor,
// socket, slots and ports; a case's size, front, fans and slots; a PSU's size, fan,
// cabling and wattage; a cooler's radiator size, fans, screen… with its brand printed on.
// Each is made in the frame of the category's hand-made model, so it mounts the same way
// in the 3D build viewer; its colours come from the product photo by material name
// (Product.modelLook — `npm run models:looks -- --category <c>` after this run).
//   --preview <dir>  also renders a PNG per product into <dir>, beside its .glb
//   --apply          uploads each .glb and adds it as the product's model (…-web.glb),
//                    replacing one this script made before (never an uploaded model)
//   --keep <dir>     leaves a copy of each .glb in <dir> (no pictures, so much faster)
//   --from <dir>     takes the .glb files a --keep or --preview run left in <dir> instead of building again
//   --force          also products that already have a model of their own
// What a name doesn't say (a liquid cooler's pump: round or square, screen or RGB) is read
// from the product's photos by the AI model once and kept in Product.modelLook.form.
// Each run with --apply logs the new rows to prisma/backups/<category>-models-<time>.json.

const run = promisify(execFile)
const BLENDER = process.env.BLENDER_PATH || 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const GENERATOR = path.join(__dirname, 'gen_parts.py')
const BATCH = 15

const arg = (name: string) => {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

type Sheet = { label: string; value: string }[] | undefined
const spec = (sheet: Sheet, label: RegExp) => sheet?.find((r) => label.test(r.label))?.value ?? ''
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const has = (text: string, re: RegExp) => re.test(text.toUpperCase())

/** The brand: the spec's, else the first word after the "(…)" category tag in the name. */
function brandOf(name: string, sheet: Sheet, fallback?: string) {
  const b = (spec(sheet, /^brands?$/i) || fallback || '').trim()
  if (b) return b.toUpperCase().slice(0, 16)
  const after = name.replace(/^[^)]*\)\s*/, '').replace(/^\([^)]*\)\s*/, '')
  return (after.split(/\s+/)[0] ?? '').toUpperCase().slice(0, 16)
}

/** Every number in mm (cm values are scaled). */
function mmList(text: string) {
  const cm = /\bcm\b/i.test(text)
  return (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number).map((n) => (cm ? n * 10 : n))
}

const KIND: Partial<Record<CatalogCategory, string>> = {
  cpu: 'cpu', motherboard: 'board', ram: 'ram', storage: 'ssd', psu: 'psu', case: 'case',
  liquid_cooler: 'aio', air_cooler: 'air',
}

function cpuJob(name: string, sheet: Sheet) {
  const sock = (spec(sheet, /socket/i) + ' ' + name).toUpperCase()
  const socket = /AM5/.test(sock) ? 'AM5' : /AM4/.test(sock) ? 'AM4' : /1851/.test(sock) ? 'LGA1851' : /1200/.test(sock) ? 'LGA1200' : 'LGA1700'
  const proc = (spec(sheet, /processor number/i) || name).toUpperCase().replace(/[®™]/g, '')
  if (socket.startsWith('AM')) {
    const m = proc.match(/RYZEN\s*(\d)\s*(?:PRO\s*)?([0-9]{3,5}[A-Z0-9]*)/) ?? name.toUpperCase().match(/RYZEN\s*(\d)\s*(?:PRO\s*)?([0-9]{3,5}[A-Z0-9]*)/)
    return { socket, brand_line: 'AMD', line1: m ? `RYZEN ${m[1]}` : 'RYZEN', line2: m ? m[2] : '' }
  }
  const ultra = proc.match(/ULTRA\s*(\d)\s*([0-9]{3}[A-Z]*)/) ?? name.toUpperCase().match(/ULTRA\s*(\d)\s*([0-9]{3}[A-Z]*)/)
  if (ultra) return { socket, brand_line: 'intel', line1: `CORE ULTRA ${ultra[1]}`, line2: ultra[2] }
  const core = proc.match(/I(\d)[\s-]*([0-9]{4,5}[A-Z]*)/) ?? name.toUpperCase().match(/I(\d)[\s-]*([0-9]{4,5}[A-Z]*)/)
  return { socket, brand_line: 'intel', line1: core ? `CORE i${core[1]}` : 'CORE', line2: core ? `i${core[1]}-${core[2]}` : '' }
}

function ramJob(name: string, sheet: Sheet, brand: string) {
  const n = name.toUpperCase()
  const rgb = /RGB/.test(n)
  const kit = n.match(/\((\d+)\s*X\s*(\d)\)/)
  const sticks = kit ? clamp(Number(kit[2]), 1, 2) : /KIT/.test(n) ? 2 : 1
  const type = (spec(sheet, /memory type/i) || (n.match(/DDR\d/) ?? ['DDR4'])[0]).toUpperCase()
  const cap = (spec(sheet, /capacity/i) || (n.match(/\d+GB/) ?? [''])[0]).replace(/\s*\(.*\)/, '').toUpperCase()
  const height = rgb ? 0.045 : /LPX|LOW ?PROFILE|VALUE|BASIC|FURY BEAST(?! RGB)/.test(n) ? 0.034 : 0.04
  return {
    rgb, sticks, height, ddr: type.includes('5') ? 5 : 4, brand,
    series: (spec(sheet, /series/i) || '').toUpperCase().slice(0, 24), spec: `${type} ${cap}`.trim(),
  }
}

function storageJob(name: string, sheet: Sheet, brand: string) {
  const n = name.toUpperCase()
  const cap = (n.match(/\b\d+(?:\.\d+)?\s*(?:TB|GB)\b/) ?? [''])[0].replace(/\s+/, '')
  const model = name.replace(/^[^)]*\)\s*/, '').replace(new RegExp(`^${brand}\\s*`, 'i'), '').split(/\s+\d+(?:\.\d+)?\s*(?:TB|GB)/i)[0]
  if (/\bHDD\b|HARD ?DIS|BARRACUDA|IRONWOLF|\bWD (BLUE|RED|PURPLE)\b.*RPM/.test(n)) {
    return { hdd: true, brand, line: `${model.toUpperCase()} ${cap}`.trim().slice(0, 30) }
  }
  const ff = (spec(sheet, /form factor/i) + ' ' + n)
  const length = /2230/.test(ff) ? 0.03 : /2242/.test(ff) ? 0.042 : 0.08
  return { length, heatsink: /HEATSINK|HEAT ?SINK|\bHS\b|BLADE|PS5/.test(n), brand, line: `${model.toUpperCase()} ${cap}`.trim().slice(0, 30) }
}

function psuJob(name: string, sheet: Sheet, brand: string) {
  const n = name.toUpperCase()
  const ff = (spec(sheet, /form factor/i) + ' ' + n).toUpperCase()
  const watts = Number(spec(sheet, /continuous power|wattage|power/i).match(/\d{3,4}/)?.[0] ?? n.match(/(\d{3,4})\s*W\b/)?.[1] ?? 650)
  const size = /SFX-?L/.test(ff) ? { w: 0.125, d: 0.13, h: 0.0635 } : /SFX/.test(ff) ? { w: 0.125, d: 0.1, h: 0.0635 }
    : { w: 0.15, d: watts <= 750 ? 0.14 : watts <= 1000 ? 0.16 : 0.18, h: 0.086 }
  const fanMm = Number(spec(sheet, /fan size/i).match(/\d{2,3}/)?.[0] ?? 0) || (size.h < 0.08 ? 92 : 120)
  const mod = (spec(sheet, /modular/i) + ' ' + n).toUpperCase()
  const modular = /FULL|\bFM\b|FULLY/.test(mod) ? 'full' : /SEMI|\bSM\b/.test(mod) ? 'semi' : 'non'
  const eff = (spec(sheet, /efficien|80/i) + ' ' + n).toUpperCase()
  const rating = ['TITANIUM', 'PLATINUM', 'GOLD', 'SILVER', 'BRONZE', 'WHITE'].find((r) => eff.includes(r))?.toLowerCase() ?? 'white'
  return { ...size, fan: fanMm / 1000, modular, watts: `${watts}W`, rating, brand }
}

function boardJob(name: string, sheet: Sheet, brand: string) {
  const n = name.toUpperCase()
  const ffText = (spec(sheet, /form factor/i) + ' ' + n).toUpperCase()
  const form = /ITX/.test(ffText) ? 'ITX' : /M-?ATX|MICRO|MATX|\bM\b/.test(ffText) || /\d{3,4}M[- ]/.test(n) ? 'MATX' : 'ATX'
  const dims = mmList(spec(sheet, /dimension/i)).filter((v) => v >= 150 && v <= 340)
  let h = form === 'ATX' ? 305 : form === 'MATX' ? 244 : 170
  let w = form === 'ATX' ? 244 : form === 'MATX' ? 244 : 170
  if (dims.length >= 2) {
    h = Math.max(dims[0], dims[1])
    w = Math.min(dims[0], dims[1])
  }
  h = form === 'ATX' ? 305 : form === 'MATX' ? clamp(h, 200, 244) : 170
  w = form === 'ITX' ? 170 : clamp(w, 200, 277)
  const sock = (spec(sheet, /socket/i) + ' ' + n).toUpperCase()
  const socket = /AM5/.test(sock) ? 'AM5' : /AM4/.test(sock) ? 'AM4' : /1851/.test(sock) ? 'LGA1851' : /1200/.test(sock) ? 'LGA1200' : 'LGA1700'
  const slotsText = spec(sheet, /expansion/i).toUpperCase()
  const x16 = [...slotsText.matchAll(/(\d)\s*X\s*PCI\S*\s*(?:EXPRESS\s*)?\S*\s*X16/g)].reduce((s, m) => s + Number(m[1]), 0) || 1
  const x1 = [...slotsText.matchAll(/(\d)\s*X\s*PCI\S*\s*(?:EXPRESS\s*)?\S*\s*X(?:1|4)\b/g)].reduce((s, m) => s + Number(m[1]), 0)
  const storage = spec(sheet, /storage/i).toUpperCase()
  const m2 = Number(storage.match(/(\d)\s*X\s*M\.?2/)?.[1] ?? 1)
  const sata = Number(storage.match(/(\d)\s*X\s*SATA/)?.[1] ?? 4)
  const mem = Number(spec(sheet, /memory slots/i).match(/\d/)?.[0] ?? (form === 'ITX' ? 2 : 4))
  const power = spec(sheet, /power pin/i)
  const cpuPower = Math.max(1, (power.match(/\+\s*\d/g) ?? ['+8']).length)
  const io = spec(sheet, /rear panel|i\/o/i).toUpperCase()
  const ports = [
    ...(/WI-?FI|WIRELESS|\bAX\b|\bBE\b/.test(n + ' ' + io) ? ['wifi'] : []),
    'usb', 'usb', 'lan', 'usb',
    ...(/HDMI|DISPLAY ?PORT|DVI|D-SUB/.test(io) || !io ? ['hdmi'] : []),
    'usb', 'audio',
  ]
  const chipset = (spec(sheet, /chipset/i).match(/[ABHXZQW]\d{3}[A-Z]?/) ?? n.match(/\b[ABHXZ]\d{3}[A-Z]?\b/) ?? [''])[0]
  return {
    form, w: w / 1000, h: h / 1000, socket, dimm: mem >= 4 ? 4 : 2, x16: clamp(x16, 1, 3), x1: clamp(x1, 0, 3), m2: clamp(m2, 1, 5),
    sata: clamp(sata, 0, 8), cpu_power: clamp(cpuPower, 1, 2), io: ports, brand, chipset,
  }
}

function caseJob(name: string, sheet: Sheet, brand: string, photos: ProductForm | null) {
  const n = name.toUpperCase()
  const form = /E-?ATX|\(ATX\)|\bATX\b/.test(n.replace(/M-?ATX|MATX|MICRO/g, '')) ? 'ATX' : /M-?ATX|MATX|MICRO/.test(n) ? 'MATX' : /ITX/.test(n) ? 'ITX' : 'ATX'
  const dimLabel = sheet?.find((r) => /dimension/i.test(r.label))
  const nums = mmList(dimLabel?.value ?? '').filter((v) => v >= 150 && v <= 700)
  let d = 0.42, w = 0.22, h = form === 'ATX' ? 0.47 : form === 'MATX' ? 0.41 : 0.33
  if (nums.length >= 3) {
    const lbl = (dimLabel?.label ?? '').toUpperCase().replace(/\s+/g, '')
    const order = lbl.match(/([DWLH])X([DWLH])X([DWLH])/)
    const val: Record<string, number> = {}
    if (order) order.slice(1, 4).forEach((k, i) => (val[k === 'L' ? 'D' : k] = nums[i]))
    if (val.D && val.W && val.H) {
      d = val.D / 1000; w = val.W / 1000; h = val.H / 1000
    } else {
      const sorted = [...nums.slice(0, 3)].sort((a, b) => a - b)
      w = sorted[0] / 1000; d = sorted[1] / 1000; h = sorted[2] / 1000
    }
  }
  const shape = caseShape(name, photos, w >= 0.265)
  // some specs give height before width: a case is wider than tall only as a show case
  if (w > h) [w, h] = [h, w]
  if (shape.dims) [d, w, h] = shape.dims.map((v) => v / 1000)
  const minH = form === 'ATX' ? 0.38 : form === 'MATX' ? 0.33 : 0.3
  const fanText = (spec(sheet, /fan install|pre-?install|included fan|fan/i) + ' ').toUpperCase()
  return {
    form, d: clamp(d, 0.24, 0.66), w: clamp(w, 0.195, 0.43), h: clamp(h, minH, 0.7), shape,
    argb: /RGB/.test(fanText + n) || photos?.fans_rgb === 'true',
    slots: clamp(Number(spec(sheet, /expansion/i).match(/\d+/)?.[0] ?? (form === 'ATX' ? 7 : form === 'MATX' ? 4 : 2)), 1, 9), brand,
  }
}

function aioJob(name: string, brand: string, form: ProductForm | null) {
  const n = name.toUpperCase()
  const size = Number(n.match(/\b(120|240|280|360|420)\b/)?.[1] ?? 240)
  const fanSize = size % 140 === 0 ? 0.14 : 0.12
  return {
    fans: Math.round(size / (fanSize * 1000)), fan_size: fanSize, argb: /RGB/.test(n),
    lcd: form?.pump_top ? form.pump_top === 'lcd' : /LCD|DIGITAL|SCREEN|DISPLAY|\bTD\b|ELITE CAPELLIX XT|PANORAMA/.test(n),
    pump_top: form?.pump_top, pump_shape: form?.pump_shape ?? 'round', brand,
  }
}

function airJob(name: string, brand: string) {
  const n = name.toUpperCase()
  const towers = /DUAL TOWER|TWIN TOWER|\bD15\b|620|\bDT\b|PHANTOM|ASSASSIN|FROZN A720/.test(n) ? 2 : 1
  const fans = towers === 2 || /DUAL FAN|TWIN FAN|2 ?FAN|\bX2\b/.test(n) ? 2 : 1
  const height = /LOW ?PROFILE|\bL9|\bL12|IS-|904/.test(n) ? 0.125 : 0.155
  return { towers, fans, pipes: towers === 2 ? 6 : 4, argb: /RGB/.test(n), height, brand }
}

const yes = (v?: string) => v === 'true'
const count = (v?: string) => Math.max(0, Math.min(4, Number(v) || 0))

/** What the photos showed overrides what the name and specs suggested. */
function applyForm(kind: string, job: Record<string, unknown>, f: ProductForm) {
  if (kind === 'board') {
    Object.assign(job, {
      rgb_zones: (f.rgb_zones ?? '').split(',').filter(Boolean), io_screen: yes(f.io_screen), accent: f.accent ?? 'none',
      heatsink_style: f.heatsink_style ?? 'finned', debug_display: yes(f.debug_display), onboard_buttons: yes(f.onboard_buttons),
      m2_heatsinks: count(f.m2_heatsinks),
    })
  } else if (kind === 'ram') {
    const rgb = yes(f.rgb)
    Object.assign(job, { rgb, spreader: f.spreader ?? 'angular', height: rgb ? 0.045 : f.spreader === 'none' ? 0.031 : f.spreader === 'flat' ? 0.034 : job.height })
  } else if (kind === 'air') {
    Object.assign(job, { top_rgb: yes(f.top_rgb), fan_rgb: yes(f.fan_rgb), top_screen: yes(f.top_screen), argb: yes(f.top_rgb) || yes(f.fan_rgb) })
  }
}

async function main() {
  const category = arg('--category') as CatalogCategory | undefined
  const kind = category && KIND[category]
  if (!category || !kind) throw new Error(`--category must be one of ${Object.keys(KIND).join(', ')}`)
  const apply = process.argv.includes('--apply')
  const force = process.argv.includes('--force')
  const previewDir = arg('--preview')
  const fromDir = arg('--from')
  const keepDir = arg('--keep') ?? previewDir
  if (keepDir) fs.mkdirSync(keepDir, { recursive: true })
  const ids = arg('--ids')?.split(',').map((s) => s.trim()).filter(Boolean)
  const limit = Number(arg('--limit')) || undefined
  if (previewDir) fs.mkdirSync(previewDir, { recursive: true })
  if (!fs.existsSync(BLENDER)) throw new Error(`Blender not found at ${BLENDER} (set BLENDER_PATH)`)
  const generatedName = `${category}-generated.web.glb`

  const products = await prisma.product.findMany({
    where: {
      category, status: 'active',
      ...(ids ? { id: { in: ids } } : {}),
      // a product with an uploaded model keeps it; one with only a generated model is redone with --force
      ...(force || ids ? { modelAssets: { none: { fileName: { not: generatedName } } } } : { modelAssets: { none: {} } }),
    },
    select: {
      id: true, name: true, modelLook: true,
      images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 3, select: { url: true } },
    },
    orderBy: { id: 'asc' },
    take: limit,
  })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${category}-models-`))
  const jobs: Record<string, unknown>[] = []
  for (const p of products) {
    const detail = (await productCatalogRepository.getOne(category as never, p.id).catch(() => null)) as
      | { brand?: string; specSheet?: Sheet }
      | null
    const sheet = detail?.specSheet
    const brand = brandOf(p.name, sheet, detail?.brand)
    const form = hasForm(category) ? await productForm(p, category) : null
    const params = kind === 'cpu' ? cpuJob(p.name, sheet) : kind === 'ram' ? ramJob(p.name, sheet, brand)
      : kind === 'ssd' ? storageJob(p.name, sheet, brand) : kind === 'psu' ? psuJob(p.name, sheet, brand)
      : kind === 'board' ? boardJob(p.name, sheet, brand) : kind === 'case' ? caseJob(p.name, sheet, brand, form)
      : kind === 'aio' ? aioJob(p.name, brand, form) : airJob(p.name, brand)
    if (form) applyForm(kind, params as Record<string, unknown>, form)
    jobs.push({
      kind, id: p.id, name: p.name, out: path.join(dir, `${p.id}.glb`),
      preview: previewDir ? path.join(previewDir, `${p.id}.png`) : undefined,
      white: /WHITE|SNOW|ICE\b|\bW\)|\(W\)/.test(p.name.toUpperCase()),
      materials: lookMaterials(p.modelLook) ?? {},
      ...params,
    })
  }
  console.log(`${jobs.length} ${category} product(s) to build${apply ? ' and upload' : ' (dry run)'}`)

  const created: { productId: string; assetId: string; url: string }[] = []
  const logFile = path.join(__dirname, '..', '..', 'prisma', 'backups', `${category}-models-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  let built = 0, failed = 0
  for (let i = 0; i < jobs.length; i += BATCH) {
    const batch = jobs.slice(i, i + BATCH)
    const jobsFile = path.join(dir, `jobs-${i}.json`)
    fs.writeFileSync(jobsFile, JSON.stringify(batch))
    let stdout = ''
    if (fromDir) {
      for (const job of batch) {
        const file = path.join(fromDir, `${job.id}.glb`)
        if (!fs.existsSync(file)) continue
        fs.copyFileSync(file, job.out as string)
        stdout += `BUILT ${job.id}\n`
      }
    } else try {
      ;({ stdout } = await run(BLENDER, ['-b', '--factory-startup', '--python', GENERATOR, '--', jobsFile, ...(previewDir ? ['--preview'] : [])],
        { maxBuffer: 256 * 1024 * 1024, timeout: 60 * 60_000 }))
    } catch (error) {
      stdout = String((error as { stdout?: string }).stdout ?? '')
    }
    for (const job of batch) {
      const id = job.id as string
      const name = (job.name as string).slice(0, 70)
      const out = job.out as string
      if (!stdout.includes(`BUILT ${id}`) || !fs.existsSync(out)) {
        failed++
        console.log(`FAIL ${name}  ${stdout.split('\n').find((l) => l.startsWith(`FAILED ${id}`)) ?? 'no output'}`)
        continue
      }
      built++
      const glb = fs.readFileSync(out)
      if (keepDir && !fromDir) fs.copyFileSync(out, path.join(keepDir, `${id}.glb`))
      const summary = `${(glb.length / 1024).toFixed(0)} KB`
      if (!apply) {
        console.log(`ok   ${summary}  ${name}`)
        continue
      }
      const url = await uploadImage(`product-model-assets/${id}-${Date.now()}-web.glb`, glb, 'model/gltf-binary')
      const asset = await prisma.productModelAsset.create({
        data: { productId: id, url, fileName: generatedName, contentType: 'model/gltf-binary', fileSizeBytes: glb.length },
      })
      created.push({ productId: id, assetId: asset.id, url })
      const old = await prisma.productModelAsset.findMany({
        where: { productId: id, fileName: generatedName, id: { not: asset.id } },
        select: { id: true, url: true },
      })
      if (old.length) {
        await prisma.productModelAsset.deleteMany({ where: { id: { in: old.map((o) => o.id) } } })
        await removeStored(old.map((o) => o.url))
      }
      fs.mkdirSync(path.dirname(logFile), { recursive: true })
      fs.writeFileSync(logFile, JSON.stringify(created, null, 1))
      const look = await prisma.product.findUnique({ where: { id }, select: { modelLook: true } })
      if (look?.modelLook && typeof look.modelLook === 'object') {
        await prisma.product.update({ where: { id }, data: { modelLook: { ...(look.modelLook as object), modelUrl: url } } })
      }
      console.log(`ok   ${summary}  ${name}`)
    }
    console.log(`… ${Math.min(i + BATCH, jobs.length)}/${jobs.length}`)
  }
  fs.rmSync(dir, { recursive: true, force: true })
  console.log(`done: ${built} built, ${failed} failed${apply ? `, ${created.length} uploaded (log: ${path.relative(process.cwd(), logFile)})` : ''}`)
}

// Delete replaced model files from the images bucket (best effort).
async function removeStored(urls: string[]) {
  const marker = '/storage/v1/object/public/images/'
  const paths = urls.map((u) => u.split(marker)[1]).filter((p): p is string => !!p)
  if (!paths.length || !process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return
  const { error } = await createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY).storage.from('images').remove(paths)
  if (error) console.log(`  (could not delete old files: ${error.message})`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
