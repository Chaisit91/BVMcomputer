// The materials of a .glb 3D model, read from its JSON chunk — names and current
// look, which the AI is shown and the storefront matches by name (assembleBuild.ts).

export interface GlbMaterial {
  name: string
  /** #rrggbb from the base colour factor (white when only a texture colours it). */
  color: string
  metalness: number
  roughness: number
  /** Its colour comes from an image; a colour set on it tints that image. */
  textured: boolean
  /** Gives off light (LEDs, RGB strips, screens). */
  emissive: boolean
}

const toHex = (v: number) => {
  // glTF colour factors are linear; show them as sRGB like the photo palette.
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055
  return Math.round(Math.max(0, Math.min(1, s)) * 255).toString(16).padStart(2, '0')
}

export async function glbMaterials(url: string): Promise<GlbMaterial[]> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`download ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a .glb file')
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'))
  const seen = new Set<string>()
  const out: GlbMaterial[] = []
  for (const m of json.materials ?? []) {
    if (!m.name || seen.has(m.name)) continue
    seen.add(m.name)
    const pbr = m.pbrMetallicRoughness ?? {}
    const [r, g, b] = pbr.baseColorFactor ?? [1, 1, 1, 1]
    const em = m.emissiveFactor ?? [0, 0, 0]
    out.push({
      name: m.name,
      color: '#' + toHex(r) + toHex(g) + toHex(b),
      metalness: pbr.metallicFactor ?? 1,
      roughness: pbr.roughnessFactor ?? 1,
      textured: Boolean(pbr.baseColorTexture),
      emissive: Boolean(m.emissiveTexture) || em.some((v: number) => v > 0.05),
    })
  }
  return out
}
