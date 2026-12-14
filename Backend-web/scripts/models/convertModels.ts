// Converts the 3D models already stored into the web .glb the storefront's 3D build
// view loads. New uploads are converted automatically (src/modules/product-model-asset/
// modelConversion.ts), and the server converts anything left over when it starts;
// this does the same by hand, and with --force redoes every model after the
// converter changes (new mounts, new clean-up).
//
//   npm run models:convert                      dry run: lists what would be converted
//   npm run models:convert -- --apply           converts products without a web .glb
//   npm run models:convert -- --apply --force   reconverts every product with a model
//
// Needs Blender (BLENDER_PATH, or the default Windows install path).
import { prisma } from '../../src/lib/prisma'
import { blenderAvailable, convertProductModel, pendingConversions } from '../../src/modules/product-model-asset/modelConversion'

const apply = process.argv.includes('--apply')
const force = process.argv.includes('--force')

async function main() {
  const todo = await pendingConversions(force)

  console.log(`${todo.length} product model(s) to convert${apply ? '' : ' (dry run — add --apply to convert)'}`)
  for (const p of todo) console.log(`  ${p.category.padEnd(13)} ${p.source.padEnd(24)} ${p.name.slice(0, 60)}`)
  if (!apply || !todo.length) return
  if (!blenderAvailable()) throw new Error('Blender not found — set BLENDER_PATH')

  for (const p of todo) {
    const result = await convertProductModel(p.id)
    console.log(`  ${p.category.padEnd(13)} ${result.status === 'converted' ? `${result.fileName} (${(result.bytes / 1048576).toFixed(1)} MB)` : `skipped: ${result.reason}`}`)
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
