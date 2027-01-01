import { execFile } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { promisify } from 'util'
import { prisma } from '../../lib/prisma'
import { removeUploaded, uploadImage } from '../../utils/uploadImage'

// Every 3D model an admin uploads is turned into the web .glb the storefront's
// 3D build view loads (src/modules/build-model), by Blender running
// scripts/models/to_web_glb.py: it bakes procedural colours into textures,
// drops cameras/lights, splits a liquid cooler into pump, screen and radiator and
// adds the Mount_* points the parts are assembled on.
//
// One converted file per product: "<name>.web.glb", stored as …-web.glb. A new
// upload replaces it; deleting the last source model removes it. Conversions
// run one at a time in the background so an upload answers at once.
// When the server starts it queues every model that isn't converted yet (lost to a
// restart, or uploaded while Blender wasn't available). Without Blender
// (BLENDER_PATH) nothing is converted and a warning is logged.

const run = promisify(execFile)
const BLENDER = process.env.BLENDER_PATH || 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const CONVERTER = path.join(__dirname, '..', '..', '..', 'scripts', 'models', 'to_web_glb.py')
const SOURCE_EXTENSIONS = ['blend', 'glb', 'gltf', 'fbx', 'obj']
const PART_CATEGORIES = new Set(['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'psu', 'case', 'air_cooler', 'liquid_cooler'])
const CONVERTED_SUFFIX = '-web.glb'
const TIMEOUT_MS = 10 * 60_000

export const isConverted = (asset: { url: string }) => asset.url.endsWith(CONVERTED_SUFFIX)
const extensionOf = (fileName: string) => fileName.toLowerCase().split('.').pop() ?? ''
/** A model file the converter can read (and not one it produced). */
export const isModelSource = (asset: { url: string; fileName: string }) =>
  !isConverted(asset) && SOURCE_EXTENSIONS.includes(extensionOf(asset.fileName))

/**
 * A .gltf/.glb may name other files for Blender to read, and what it reads ends up in the public .glb. An upload is
 * one file, so anything it needs has to be inside it.
 */
export function assertSelfContained(model: Buffer) {
  const isGlb = model.toString('latin1', 0, 4) === 'glTF'
  const json = JSON.parse((isGlb ? model.subarray(20, 20 + model.readUInt32LE(12)) : model).toString('utf8'))
  for (const part of [...(json.buffers ?? []), ...(json.images ?? [])]) {
    if (part.uri !== undefined && !/^data:[^,]*;base64,/.test(part.uri)) throw new Error('the model refers to files outside itself')
  }
}

// Blender reads untrusted files, so it is not handed the server's keys.
const blenderEnv = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => !/KEY|SECRET|TOKEN|PASSWORD|DATABASE|_URL/i.test(name)))

export const blenderAvailable = () => fs.existsSync(BLENDER)

/** Removes a product's converted .glb(s), except `keepId` and, with `keepGenerated`, those from scripts/models. */
async function dropConverted(productId: string, keepId?: string, keepGenerated = false) {
  const old = await prisma.productModelAsset.findMany({ where: { productId } })
  for (const asset of old.filter((a) => isConverted(a) && a.id !== keepId && !(keepGenerated && a.fileName.endsWith('-generated.web.glb')))) {
    await prisma.productModelAsset.delete({ where: { id: asset.id } })
    await removeUploaded(asset.url)
  }
}

/** Products whose newest source model has no converted .glb newer than it (all of them with force). */
export async function pendingConversions(force = false) {
  const products = await prisma.product.findMany({
    where: { modelAssets: { some: {} }, category: { in: [...PART_CATEGORIES] as any } },
    select: { id: true, name: true, category: true, modelAssets: { orderBy: { createdAt: 'desc' } } },
  })
  return products.flatMap((p) => {
    const source = p.modelAssets.find(isModelSource)
    const converted = p.modelAssets.find(isConverted)
    if (!source || (!force && converted && converted.createdAt >= source.createdAt)) return []
    return [{ id: p.id, name: p.name, category: p.category, source: source.fileName }]
  })
}

export type ConversionResult =
  | { status: 'converted'; fileName: string; bytes: number }
  | { status: 'skipped'; reason: string }

/** Converts the product's newest source model into its web .glb (replacing the previous one). */
export async function convertProductModel(productId: string): Promise<ConversionResult> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, category: true, modelAssets: { orderBy: { createdAt: 'desc' } } },
  })
  if (!product) return { status: 'skipped', reason: 'product not found' }
  if (!PART_CATEGORIES.has(product.category)) return { status: 'skipped', reason: `no 3D view for ${product.category}` }
  const source = product.modelAssets.find(isModelSource)
  if (!source) {
    // What was made from the deleted upload goes; a model the generator made has no upload and stays.
    await dropConverted(productId, undefined, true)
    return { status: 'skipped', reason: 'no source model' }
  }
  if (!blenderAvailable()) return { status: 'skipped', reason: `Blender not found at ${BLENDER} (set BLENDER_PATH)` }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bvm-model-'))
  try {
    const res = await fetch(source.url)
    if (!res.ok) throw new Error(`download failed (${res.status})`)
    const ext = extensionOf(source.fileName)
    const input = path.join(dir, `in.${ext}`)
    const output = path.join(dir, 'out.glb')
    const model = Buffer.from(await res.arrayBuffer())
    if (ext === 'gltf' || ext === 'glb') assertSelfContained(model)
    fs.writeFileSync(input, model)
    // --disable-autoexec: never run Python embedded in an uploaded .blend.
    const args = ext === 'blend'
      ? ['-b', '--disable-autoexec', input, '--python', CONVERTER, '--', product.category, output]
      : ['-b', '--disable-autoexec', '--python', CONVERTER, '--', product.category, output, '--import', input]
    await run(BLENDER, args, { timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024, env: blenderEnv() })
    if (!fs.existsSync(output)) throw new Error('Blender produced no .glb')

    const glb = fs.readFileSync(output)
    const fileName = source.fileName.replace(/\.[^.]+$/, '') + '.web.glb'
    const url = await uploadImage(`product-model-assets/${product.id}-${Date.now()}${CONVERTED_SUFFIX}`, glb, 'model/gltf-binary')
    const created = await prisma.productModelAsset.create({
      data: { productId, url, fileName, contentType: 'model/gltf-binary', fileSizeBytes: glb.length },
    })
    await dropConverted(productId, created.id)
    return { status: 'converted', fileName, bytes: glb.length }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

/** At server start: converts what a restart or a missing Blender left behind. */
export async function queuePendingConversions() {
  const pending = await pendingConversions()
  if (!pending.length) return
  if (!blenderAvailable()) {
    console.warn(`[models] ${pending.length} model(s) not converted: Blender not found at ${BLENDER} (set BLENDER_PATH)`)
    return
  }
  console.log(`[models] converting ${pending.length} model(s) left from before`)
  for (const p of pending) queueModelConversion(p.id)
}

// ---- background queue: one conversion at a time, each product at most once in line ----
const waiting = new Set<string>()
let chain: Promise<void> = Promise.resolve()

/** Converts the product's model in the background (no-op if it's already waiting). */
export function queueModelConversion(productId: string) {
  if (waiting.has(productId)) return
  waiting.add(productId)
  console.log(`[models] ${productId}: queued for conversion`)
  chain = chain.then(async () => {
    waiting.delete(productId)
    try {
      const result = await convertProductModel(productId)
      if (result.status === 'converted') console.log(`[models] ${productId}: ${result.fileName} (${(result.bytes / 1048576).toFixed(1)} MB)`)
      else console.warn(`[models] ${productId}: not converted — ${result.reason}`)
    } catch (error) {
      console.error(`[models] ${productId}: conversion failed`, error)
    }
  })
}
