// What each case looks like, read off its product photos, for the 3D case generator
// (gen_case.py). A name takes the first entry it matches; one that matches none is guessed
// from its photo form (shapeFromForm). Colour variants of a model share an entry.

export interface CaseShape {
  /** single: PSU under a shroud · dual: PSU behind the board · tower: board faces the front, I/O up · chimney: narrow, I/O up */
  lay?: 'single' | 'dual' | 'tower' | 'chimney'
  /** The front-left edge (both on a tower): cut (x, y metres) or round (radius). None = sharp. */
  corner?: ['cut', number | [number, number]] | ['round', number]
  /** The front-right edge; with rcorner_mesh it is a vented angle holding `fa` fans. */
  rcorner?: ['cut', number | [number, number]] | ['round', number]
  rcorner_mesh?: boolean
  /** glass = a glass front; the rest are front panels. */
  front?: 'glass' | 'mesh' | 'fine' | 'hex' | 'holes' | 'tri' | 'slats' | 'wood' | 'chevron' | 'diag' | 'x' | 'solid' | 'tinted'
  /** Front panel: frame width, chin (below the infill), brow (above), corner radius, slat pitch and width. */
  frame?: number; chin?: number; brow?: number; radius?: number; pitch?: number; slat?: number
  xbars?: number; chin_wood?: boolean
  /** Opaque lower band the height of the PSU shroud (or plinth_h). */
  plinth?: 'solid' | 'mesh' | 'louver' | 'tt'; plinth_h?: number; plinth_front?: boolean
  lip?: number
  /** Height of the opaque band above the glass. */
  crown?: number
  top?: 'mesh' | 'hex' | 'slots' | 'vslot' | 'holes' | 'solid' | 'glass'
  /** Opaque front part right of the glass: what it is, where it starts (0..1 of the width), a tower's pillar width. */
  pane?: 'solid' | 'mesh' | 'hex' | 'vslot' | 'tri'; pane_x?: number; pillar?: number; post?: boolean
  /** Border of a metal side panel with a window in it; or a perforated side. */
  window?: number; side?: 'mesh'
  /** Fans it comes with: front, side (beside the board), bottom, rear, top, angled. */
  ff?: number; fs?: number; fb?: number; fr?: number; ft?: number; fa?: number
  size?: number; rsize?: number
  io?: 'top' | 'front' | 'plinth' | 'pane'
  feet?: 'block' | 'round' | 'wide' | 'skid' | 'none'
  handle?: 'bars' | 'rails'
  screen?: 'corner' | 'matrix' | 'inner' | 'front' | 'mirror' | 'mini' | 'temp'
  /** Lit lines: edge, plinth, gap, under, corner, frame, shelf (comma separated). */
  rgb?: string
  shelf?: boolean; stage?: number; spotlights?: boolean; emblem?: boolean
  psu?: 'top'; rad?: 'top' | 'bottom' | 'front' | 'left' | 'right'; front_gap?: number
  body?: string; inner?: string; trim?: string; front_col?: string; wood?: string; wood2?: string; glow?: string
  /** A shape of its own in gen_case_custom.py: a whole case, or a kit over the general one, raised by `lift` metres. */
  custom?: 'ex5'; kit?: string; lift?: number
  /** The hues (0..1) its lights run between, for custom shapes. */
  hues?: [number, number]
  /** The real size in mm (D, W, H) where the shop's spec gives the carton's. */
  dims?: [number, number, number]
}

const pano: CaseShape = { front: 'glass', top: 'mesh' }

const SHAPES: [RegExp, CaseShape][] = [
  // ASUS
  [/A31 PLUS/, { ...pano, plinth: 'louver', fs: 3, fr: 1, io: 'plinth', feet: 'wide' }],
  [/PROART PA401/, { front: 'wood', wood: '#2b1c14', wood2: '#35231a', pitch: 0.019, slat: 0.011, chin: 0.034, ff: 2, size: 0.16, fr: 1, feet: 'round', radius: 0.022 }],
  [/HYPERION/, { kit: 'hyperion', lift: 0.022, dims: [560, 232, 590], front: 'slats', pitch: 0.017, slat: 0.006, frame: 0.010, ff: 3, size: 0.14, fr: 1, feet: 'none', chin: 0.03, brow: 0.03 }],
  [/STRIX HELIOS/, { kit: 'helios', front: 'tinted', dims: [520, 242, 570], trim: '#b9bdc2', body: '#c9ccd0', inner: '#e4e6e9', ff: 3, size: 0.14, fr: 1, feet: 'wide', frame: 0.018 }],
  [/GT302/, { front: 'mesh', ff: 3, size: 0.14, fr: 1, frame: 0.014, feet: 'wide', chin: 0.034 }],
  [/GT501/, { kit: 'gt501', dims: [515, 245, 522], front: 'solid', front_col: '#eef0f2', body: '#e9ebee', inner: '#eceef0', trim: '#1b1c1f', ff: 3, fr: 1, feet: 'wide' }],
  // Cooler Master
  [/ELITE 600/, { lay: 'dual', ...pano, fs: 3, fb: 2, fr: 1, crown: 0.022, lip: 0.022, feet: 'round' }],
  [/HAF II/, { front: 'slats', xbars: 0.016, pitch: 0.013, slat: 0.004, ff: 2, size: 0.2, fr: 1, rsize: 0.14, frame: 0.016, feet: 'block', dims: [540, 260, 560] }],
  [/STAGE LCD/, { kit: 'masterframe', lay: 'dual', ...pano, stage: 0.13, crown: 0.055, lip: 0.055, screen: 'front', spotlights: true, feet: 'round', corner: ['round', 0.03] }],
  [/STAGE MIRROR/, { kit: 'masterframe', lay: 'dual', ...pano, stage: 0.13, crown: 0.055, lip: 0.055, screen: 'mirror', spotlights: true, feet: 'round', corner: ['round', 0.03] }],
  [/Q300L/, { front: 'holes', top: 'holes', window: 0.022, fr: 1, io: 'front', chin: 0.03, frame: 0.010, radius: 0.014, feet: 'round' }],
  [/QUBE 340/, { front: 'holes', top: 'holes', window: 0.022, fr: 1, io: 'front', chin: 0.03, frame: 0.010, radius: 0.014, feet: 'round', handle: 'bars', dims: [386, 230, 392] }],
  // Corsair
  [/2800X|3500X/, { ...pano, fs: 3, feet: 'wide', top: 'mesh', lip: 0.014 }],
  [/3200D/, { front: 'chevron', ff: 3, frame: 0.012, chin: 0.04, feet: 'block', io: 'top' }],
  [/AIR 5400/, { lay: 'dual', ...pano, corner: ['round', 0.030], pane: 'tri', fb: 3, crown: 0.024, lip: 0.026, feet: 'wide' }],
  [/4000D WOOD/, { front: 'wood', pitch: 0.0185, slat: 0.0115, chin: 0.038, io: 'front', ff: 3, fr: 1, frame: 0.02, radius: 0.02, feet: 'block' }],
  [/FRAME 4000D TEMPERED/, { front: 'tri', chin: 0.038, io: 'front', frame: 0.02, feet: 'block' }],
  [/FRAME 4000D/, { front: 'tri', chin: 0.038, io: 'front', ff: 3, frame: 0.02, feet: 'block' }],
  [/FRAME 4500X/, { ...pano, corner: ['round', 0.028], fs: 3, crown: 0.03, lip: 0.026, io: 'front', feet: 'none' }],
  [/WARTHOG/, { kit: 'warthog', lift: 0.045, dims: [490, 262, 452], front: 'hex', frame: 0.026, radius: 0.012, ff: 2, size: 0.14, fr: 1, window: 0.030, io: 'front', chin: 0.055, brow: 0.045, feet: 'none' }],
  // DeepCool, Gigabyte
  [/CH170/, { lay: 'chimney', front: 'glass', side: 'mesh', plinth: 'solid', screen: 'temp', glow: '#59d8e6', rad: 'left', front_gap: 0.012, feet: 'none', io: 'pane', pillar: 0.04 }],
  [/C102 GLASS/, { front: 'fine', ff: 2, fr: 1, frame: 0.024, chin: 0.034, feet: 'block' }],
  [/C103 GLASS/, { front: 'slats', pitch: 0.011, slat: 0.0042, ff: 3, fr: 1, frame: 0.010, brow: 0.045, radius: 0.016, feet: 'block' }],
  [/C500 PANORAMIC/, { ...pano, fs: 3, fr: 1, feet: 'wide', lip: 0.016, glow: undefined, dims: [437, 230, 480] }],
  // HAVN
  [/BF 360/, { front: 'slats', pitch: 0.0235, slat: 0.013, front_col: '#a89c92', trim: '#a89c92', ff: 2, size: 0.18, fr: 1, rsize: 0.14, plinth: 'solid', crown: 0.03, feet: 'block', frame: 0.008, chin: 0.012, inner: '#e9e6e2' }],
  [/HS360|HS420/, { ...pano, crown: 0.062, lip: 0.030, top: 'vslot', feet: 'none' }],
  // HYTE
  [/X50 TG/, { kit: 'x50', front: 'solid', psu: 'top', rad: 'front', radius: 0.05, frame: 0.004, chin: 0.004, brow: 0.004, window: 0.020, feet: 'skid' }],
  [/Y50/, { lay: 'dual', ...pano, corner: ['cut', [0.085, 0.085]], fs: 3, fr: 1, crown: 0.018, lip: 0.040, io: 'front', feet: 'none', top: 'vslot' }],
  [/Y60/, { lay: 'dual', ...pano, corner: ['cut', [0.080, 0.080]], fr: 1, fb: 2, crown: 0.055, lip: 0.045, feet: 'none', io: 'front', top: 'vslot' }],
  [/Y70 14\.9/, { lay: 'dual', ...pano, corner: ['cut', [0.085, 0.085]], crown: 0.040, lip: 0.040, screen: 'corner', feet: 'none', io: 'front', top: 'vslot' }],
  [/SUISEI/, { lay: 'dual', ...pano, corner: ['cut', [0.085, 0.085]], crown: 0.040, lip: 0.040, feet: 'none', io: 'front', top: 'vslot', body: '#1c2a78', inner: '#14182e', trim: '#1c2a78' }],
  [/FIREFLY/, { lay: 'dual', ...pano, corner: ['cut', [0.085, 0.085]], crown: 0.040, lip: 0.040, feet: 'none', io: 'front', top: 'vslot', body: '#a9b5b3', inner: '#4d8f8a', trim: '#4fb8ac' }],
  [/Y70/, { lay: 'dual', ...pano, corner: ['cut', [0.085, 0.085]], crown: 0.040, lip: 0.040, feet: 'none', io: 'front', top: 'vslot' }],
  // ID-Cooling
  [/VIEW 500/, { lay: 'dual', ...pano, fs: 2, fr: 1, io: 'pane', feet: 'wide' }],
  [/WARE 300/, { front: 'slats', pitch: 0.0078, slat: 0.0032, ff: 3, fr: 1, window: 0.010, feet: 'round', frame: 0.012 }],
  // iHAVECPU
  [/CRYSTAL Z6 MINI|CRYSTAL Z6M/, { lay: 'dual', ...pano, corner: ['cut', [0.060, 0.085]], fs: 2, fr: 1, lip: 0.020, feet: 'wide' }],
  [/CRYSTAL Z6/, { lay: 'dual', ...pano, corner: ['cut', [0.060, 0.085]], fs: 3, fr: 1, lip: 0.020, feet: 'wide' }],
  [/CRYSTAL Z9/, { lay: 'dual', ...pano, fs: 3, fr: 1, lip: 0.018, feet: 'wide' }],
  [/G390/, { ...pano, plinth: 'solid', fs: 2, fr: 1, io: 'plinth', feet: 'wide', crown: 0.014 }],
  [/GLACIER/, { ...pano, fs: 3, fr: 1, post: true, feet: 'wide', emblem: true, lip: 0.02 }],
  [/IHC 102 WOOD/, { front: 'wood', pitch: 0.021, slat: 0.013, ff: 2, fr: 1, io: 'front', chin: 0.055, window: 0.022, plinth: 'solid', radius: 0.012, feet: 'round' }],
  [/IHC 401TG/, { front: 'tinted', ff: 3, fr: 1, frame: 0.018, feet: 'wide' }],
  [/IHC R03/, { front: 'slats', pitch: 0.0125, slat: 0.0035, ff: 3, plinth: 'solid', io: 'plinth', window: 0.012, feet: 'round', chin: 0.012, radius: 0.014 }],
  [/IHC R06/, { front: 'fine', ff: 3, plinth: 'solid', io: 'plinth', window: 0.016, feet: 'round', chin: 0.014, radius: 0.012 }],
  [/IHC R09/, { ...pano, corner: ['round', 0.022], plinth: 'solid', fr: 1, ft: 2, io: 'plinth', feet: 'round', shelf: true, rgb: 'shelf' }],
  [/IHC R30/, { front: 'slats', pitch: 0.0205, slat: 0.0065, ff: 3, plinth: 'solid', io: 'plinth', window: 0.014, feet: 'round', chin: 0.016, brow: 0.016, frame: 0.016, radius: 0.014 }],
  [/INFINITY/, { lay: 'dual', ...pano, fs: 3, feet: 'round', post: true }],
  [/K609/, { ...pano, fs: 3, fr: 1, feet: 'wide', lip: 0.016 }],
  [/OA01/, { ...pano, plinth: 'solid', fr: 1, ft: 2, io: 'plinth', feet: 'block', crown: 0.045 }],
  [/PRISMA/, { ...pano, plinth: 'solid', fs: 2, fr: 1, feet: 'block', rgb: 'plinth' }],
  // Lian Li
  [/O11 VISION COMPACT/, { lay: 'dual', ...pano, top: 'glass', crown: 0.008, lip: 0.012, feet: 'wide' }],
  [/O11 VISION M DIGITAL/, { lay: 'dual', ...pano, crown: 0.010, lip: 0.014, feet: 'wide', screen: 'inner' }],
  [/O11 VISION M/, { lay: 'dual', ...pano, crown: 0.010, lip: 0.014, feet: 'wide' }],
  [/O11D MINI/, { lay: 'dual', ...pano, crown: 0.012, lip: 0.022, feet: 'none', io: 'front' }],
  [/VECTOR U100/, { ...pano, kit: 'u100r', corner: ['round', 0.024], plinth: 'solid', crown: 0.036, fr: 1, fb: 2, rgb: 'gap,frame', glow: '#35d6c4', io: 'plinth', feet: 'none' }],
  // Montech
  [/KING 15|KING 45/, { ...pano, corner: ['round', 0.020], plinth: 'solid', pane_x: 0.74, fb: 3, fr: 1, rgb: 'corner', io: 'front', feet: 'block', glow: undefined }],
  [/SKY TWO/, { ...pano, plinth: 'mesh', plinth_front: true, fs: 2, fr: 1, fb: 1, feet: 'skid', crown: 0.03 }],
  // MSI
  [/PANO 100R/, { lay: 'dual', ...pano, corner: ['cut', [0.050, 0.060]], fs: 3, fr: 1, lip: 0.024, feet: 'wide', dims: [444, 290, 455] }],
  [/PANO M100R/, { ...pano, corner: ['cut', [0.045, 0.055]], fs: 3, fr: 1, lip: 0.020, feet: 'wide' }],
  [/PANO 110R/, { ...pano, plinth: 'mesh', fs: 3, fr: 1, io: 'plinth', feet: 'block', glow: '#dff5a8' }],
  [/PANO 130R/, { ...pano, corner: ['round', 0.018], plinth: 'louver', fs: 3, fr: 1, io: 'plinth', feet: 'wide', glow: '#f1f59a' }],
  [/GUNGNIR/, { front: 'fine', ff: 3, fr: 1, window: 0.016, frame: 0.008, chin: 0.012, brow: 0.026, feet: 'wide' }],
  [/VIXTA/, { ...pano, kit: 'vixta', corner: ['round', 0.018], plinth: 'solid', fs: 2, size: 0.14, fr: 1, io: 'plinth', feet: 'none' }],
  // NZXT
  [/H3 FLOW/, { front: 'fine', ff: 2, size: 0.14, fr: 1, plinth: 'mesh', feet: 'wide', frame: 0.008, chin: 0.026 }],
  [/H5 FLOW/, { front: 'fine', ff: 3, fr: 1, plinth: 'mesh', feet: 'wide', frame: 0.008, chin: 0.026 }],
  [/H5 RGB/, { ...pano, corner: ['round', 0.020], plinth: 'mesh', fb: 3, fr: 1, io: 'front', feet: 'skid', rgb: 'under' }],
  [/NZXT H5/, { ...pano, corner: ['round', 0.020], plinth: 'mesh', io: 'front', feet: 'skid' }],
  [/H6 FLOW/, { lay: 'dual', ...pano, rcorner: ['cut', [0.086, 0.086]], rcorner_mesh: true, fa: 3, lip: 0.030, io: 'front', feet: 'wide' }],
  [/H6 RGB/, { lay: 'dual', ...pano, corner: ['round', 0.018], rcorner: ['cut', [0.086, 0.086]], rcorner_mesh: true, fa: 3, fb: 3, fr: 1, lip: 0.034, io: 'front', feet: 'none', rgb: 'under' }],
  [/NZXT H6/, { lay: 'dual', ...pano, corner: ['round', 0.018], rcorner: ['cut', [0.086, 0.086]], rcorner_mesh: true, lip: 0.034, io: 'front', feet: 'none' }],
  [/H7 RGB/, { ...pano, corner: ['round', 0.028], fs: 3, fb: 3, size: 0.14, fr: 1, rsize: 0.14, lip: 0.040, io: 'front', feet: 'skid', rgb: 'under' }],
  [/NZXT H7/, { ...pano, corner: ['round', 0.028], lip: 0.040, io: 'front', feet: 'skid' }],
  [/S5 RGB/, { ...pano, plinth: 'solid', fs: 3, fr: 1, io: 'front', feet: 'block' }],
  // Ocypus
  [/IOTA C50/, { lay: 'dual', ...pano, corner: ['round', 0.038], fs: 2, fr: 1, crown: 0.020, lip: 0.018, feet: 'block', screen: 'mini', window: undefined }],
  [/IOTA C70/, { lay: 'dual', ...pano, corner: ['round', 0.038], fs: 3, fr: 1, crown: 0.020, lip: 0.018, feet: 'block', screen: 'mini' }],
  [/SIGMA C50/, { lay: 'chimney', front: 'glass', side: 'mesh', corner: ['round', 0.030], plinth: 'solid', ft: 2, rgb: 'gap', io: 'front', feet: 'none', pillar: 0.012 }],
  [/GAMMA C50/, { front: 'mesh', ff: 3, fr: 1, frame: 0.014, chin: 0.036, radius: 0.016, feet: 'block' }],
  [/GAMMA C52/, { ...pano, fs: 2, fr: 1, feet: 'round', lip: 0.020 }],
  [/GAMMA C72/, { ...pano, fs: 3, fr: 1, feet: 'round', lip: 0.020 }],
  [/DELTA C40/, { front: 'fine', ff: 2, size: 0.14, fr: 1, chin: 0.058, chin_wood: true, io: 'front', window: 0.012, radius: 0.012, feet: 'round' }],
  // Phanteks
  [/EVOLV X2 D-RGB/, { ...pano, crown: 0.058, lip: 0.055, feet: 'skid', trim: '#b7bcc6', body: '#dfe2ea', inner: '#e9ebf2' }],
  [/EVOLV X2 MATRIX/, { ...pano, crown: 0.058, lip: 0.040, feet: 'skid', screen: 'matrix' }],
  [/EX5 MAX/, { custom: 'ex5', fs: 3, hues: [0.14, -0.16] }],
  [/EX5 PLUS/, { custom: 'ex5', fs: 3, hues: [0.8, 0.5] }],
  // Segotep, Thermaltake, Tryx, Zotac
  [/MEOW/, { ...pano, plinth: 'mesh', plinth_front: true, feet: 'wide', body: '#f08a2c', inner: '#f1f1f3', trim: '#f2f2f4', crown: 0.034 }],
  [/CAPO X/, { lay: 'dual', ...pano, corner: ['round', 0.018], crown: 0.018, lip: 0.030, io: 'front', feet: 'block' }],
  [/TOWER 300 \(BLACK/, { lay: 'tower', corner: ['cut', [0.075, 0.062]], plinth: 'tt', ft: 2, emblem: true }],
  [/TOWER 300 \(MATCHA/, { lay: 'tower', corner: ['cut', [0.075, 0.062]], plinth: 'tt', ft: 2, emblem: true, body: '#a3b18f', inner: '#e05aa6', trim: '#a3b18f' }],
  [/TOWER 300 \(PEACH/, { lay: 'tower', corner: ['cut', [0.075, 0.062]], plinth: 'tt', ft: 2, emblem: true, body: '#f7b58d', inner: '#7f9ee0', trim: '#f7b58d' }],
  [/TOWER 300 \(SNOW/, { lay: 'tower', corner: ['cut', [0.075, 0.062]], plinth: 'tt', ft: 2, emblem: true }],
  [/TOWER 300 \(TURQ/, { lay: 'tower', corner: ['cut', [0.075, 0.062]], plinth: 'tt', ft: 2, emblem: true, body: '#6cc4cf', inner: '#26282c', trim: '#6cc4cf' }],
  [/TOWER 600 \(BUTTER/, { lay: 'tower', corner: ['cut', [0.080, 0.062]], plinth: 'tt', ft: 2, emblem: true, body: '#f5c02e', inner: '#8c3b26', trim: '#f5c02e' }],
  [/TOWER 600 \(LIGHT/, { lay: 'tower', corner: ['cut', [0.080, 0.062]], plinth: 'tt', emblem: true, body: '#3ea62f', inner: '#e8e8ea', trim: '#3ea62f' }],
  [/TOWER 600 \(MATCHA/, { lay: 'tower', corner: ['cut', [0.080, 0.062]], plinth: 'tt', emblem: true, body: '#c3cbb0', inner: '#26282c', trim: '#c3cbb0' }],
  [/TOWER 600/, { lay: 'tower', corner: ['cut', [0.080, 0.062]], plinth: 'tt', emblem: true }],
  [/VIEW 270/, { ...pano, plinth: 'mesh', plinth_front: true, fs: 2, fr: 1, feet: 'round' }],
  [/FLOVA F50/, { front: 'fine', ff: 3, fr: 1, plinth: 'mesh', io: 'plinth', frame: 0.014, chin: 0.03, radius: 0.012, feet: 'block' }],
  [/LUCA L70/, { ...pano, corner: ['cut', [0.040, 0.050]], psu: 'top', rad: 'bottom', lip: 0.016, feet: 'wide', top: 'solid' }],
  [/ZOTAC GAMING ALLOY/, { front: 'diag', trim: '#d29a32', ff: 2, fr: 1, frame: 0.012, chin: 0.034, brow: 0.052, feet: 'block' }],
]

const PINK = { body: '#f29bbd', inner: '#f3a6c4', trim: '#f29bbd' }

/** The case's shape: from the list, else from what its photos were read as (productForm.ts). */
export function caseShape(name: string, form: Record<string, string> | null, wide: boolean): CaseShape {
  const n = name.toUpperCase()
  const known = SHAPES.find(([re]) => re.test(n))?.[1]
  const colour = /STRAWBERRY|PINK/.test(n) ? PINK : {}
  if (known) return { ...known, ...colour }
  const count = (v?: string) => Math.max(0, Math.min(3, Number(v) || 0))
  const front = form?.front ?? 'mesh'
  const glass = front === 'glass' || form?.panoramic === 'true'
  return {
    lay: wide ? 'dual' : 'single',
    front: glass ? 'glass' : front === 'solid' ? 'solid' : 'mesh',
    // behind a glass front there is no intake: those fans sit beside the board
    ...(glass ? { fs: count(form?.fans_front) } : { ff: count(form?.fans_front) }),
    fb: count(form?.fans_bottom), fr: Math.min(1, count(form?.fans_rear)),
    feet: 'block', ...(form?.rgb_strip === 'true' ? { rgb: glass ? 'corner' : 'edge' } : {}), ...colour,
  }
}
