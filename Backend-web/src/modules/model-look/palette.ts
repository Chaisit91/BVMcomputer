import sharp from 'sharp'

// The main colours of a product photo, measured from its pixels — an AI model is
// asked which part of the 3D model each colour belongs to (model-look.service.ts),
// but never asked to name a colour itself: models misjudge exact colours.
//
// Shop photos are a product on a plain (usually white) backdrop, so the backdrop
// is taken away first: every pixel reachable from the image border through
// pixels close to the border's colour. What's left is grouped with k-means.

export interface PaletteColor {
  /** #rrggbb */
  hex: string
  /** Share of the product's pixels, 0-1. */
  share: number
}

const SIZE = 128
const MAX_COLORS = 8
/** Squared RGB distance under which a pixel still counts as backdrop. */
const BACKDROP_DIST2 = 28 * 28
const MIN_SHARE = 0.015

const hex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')

export async function photoPalette(image: Buffer): Promise<PaletteColor[]> {
  const { data, info } = await sharp(image)
    .flatten({ background: '#ffffff' })
    .resize(SIZE, SIZE, { fit: 'inside' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const at = (i: number) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]] as const

  // Backdrop colour: the median of the border pixels, per channel.
  const border: number[] = []
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1)
  const median = (c: number) => border.map((i) => at(i)[c]).sort((a, b) => a - b)[border.length >> 1]
  const bg = [median(0), median(1), median(2)]
  const nearBg = (i: number) => {
    const [r, g, b] = at(i)
    return (r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2 < BACKDROP_DIST2
  }

  // Flood fill the backdrop in from the border.
  const backdrop = new Uint8Array(w * h)
  const stack = border.filter(nearBg)
  for (const i of stack) backdrop[i] = 1
  while (stack.length) {
    const i = stack.pop()!
    const x = i % w
    for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (n >= 0 && n < w * h && !backdrop[n] && nearBg(n)) {
        backdrop[n] = 1
        stack.push(n)
      }
    }
  }

  const pixels: number[][] = []
  for (let i = 0; i < w * h; i++) if (!backdrop[i]) pixels.push([...at(i)])
  if (pixels.length < 50) return []

  // k-means, seeded deterministically (farthest-point) so the same photo gives the same palette.
  const dist2 = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
  const centers: number[][] = [pixels[0]]
  while (centers.length < Math.min(MAX_COLORS, pixels.length)) {
    let best = pixels[0], bestD = -1
    for (const p of pixels) {
      const d = Math.min(...centers.map((c) => dist2(p, c)))
      if (d > bestD) { bestD = d; best = p }
    }
    if (bestD < 100) break // the rest is all close to a centre already
    centers.push(best)
  }
  const owner = new Array<number>(pixels.length).fill(0)
  for (let round = 0; round < 12; round++) {
    pixels.forEach((p, i) => {
      let best = 0
      for (let c = 1; c < centers.length; c++) if (dist2(p, centers[c]) < dist2(p, centers[best])) best = c
      owner[i] = best
    })
    const sums = centers.map(() => [0, 0, 0, 0])
    pixels.forEach((p, i) => { const s = sums[owner[i]]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++ })
    sums.forEach((s, c) => { if (s[3]) centers[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]] })
  }
  // A photo's colours are darkened by the light falling on the product, and the 3D view shades the
  // model again: each colour is taken from the brighter half of its pixels, nearer the surface's own colour.
  const lum = (p: number[]) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]
  const colors = centers.map((_, c) => {
    const own = pixels.filter((_, i) => owner[i] === c).sort((a, b) => lum(b) - lum(a))
    const lit = own.slice(0, Math.max(1, Math.ceil(own.length / 2)))
    const mean = (k: number) => lit.reduce((sum, p) => sum + p[k], 0) / lit.length
    return { rgb: [mean(0), mean(1), mean(2)], count: own.length }
  })
  return colors
    .map(({ rgb, count }) => ({ hex: hex(rgb[0], rgb[1], rgb[2]), share: count / pixels.length }))
    .filter((c) => c.share >= MIN_SHARE)
    .sort((a, b) => b.share - a.share)
    .map((c) => ({ ...c, share: Math.round(c.share * 1000) / 1000 }))
}
