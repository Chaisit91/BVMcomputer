// What each case looks like, read off its product photos, for the 3D case generator
// (gen_case.py). A name takes the first entry it matches; one that matches none is guessed
// from its photo form (shapeFromForm). Colour variants of a model share an entry.

type Pattern = 'hex' | 'fine' | 'sq' | 'bigsq' | 'big' | 'dot' | 'slot' | 'vslot' | 'tri' | 'slant' | 'brick' | 'pill' | 'long' | 'ribs' | 'vribs' | 'weave' | 'lattice'

export interface CaseShape {
  /** single: PSU under a shroud · dual: PSU behind the board · tower: board faces the front, I/O up · chimney: narrow, I/O up */
  lay?: 'single' | 'dual' | 'tower' | 'chimney'
  /** The front-left edge (both on a tower): cut (x, y metres) or round (radius). None = sharp. */
  corner?: ['cut', number | [number, number]] | ['round', number]
  /** The front-right edge; with rcorner_mesh it is a vented angle holding `fa` fans. */
  rcorner?: ['cut', number | [number, number]] | ['round', number]
  rcorner_mesh?: boolean
  /** glass = a glass front; the rest are front panels. */
  front?: 'glass' | 'mesh' | 'fine' | 'hex' | 'holes' | 'tri' | 'slats' | 'wood' | 'chevron' | 'diag' | 'x' | 'solid' | 'tinted' | 'dot' | 'weave' | 'pills'
  /** pills: how many openings; dome: how far a mesh front bulges; backsq: square holes behind slats. */
  wrap?: number; slots_n?: number; dome?: number; backsq?: boolean
  /** Front panel: frame width, chin (below the infill), brow (above), corner radius, slat pitch and width. */
  frame?: number; chin?: number; brow?: number; radius?: number; pitch?: number; slat?: number
  xbars?: number; chin_wood?: boolean
  /** Opaque lower band the height of the PSU shroud (or plinth_h). */
  plinth?: 'solid' | 'mesh' | 'louver' | 'tt' | 'ribs' | 'weave' | 'band' | 'slant' | 'sq' | 'vribs' | 'long' | 'hex' | 'tri'
  plinth_h?: number; plinth_front?: boolean; plinth_span?: [number, number]
  lip?: number
  /** Height of the opaque band above the glass. */
  crown?: number
  top?: Pattern | 'mesh' | 'slots' | 'holes' | 'solid' | 'glass'
  /** Opaque front part right of the glass: what it is, where it starts (0..1 of the width), a tower's pillar width. */
  pane?: Pattern | 'solid' | 'mesh' | 'brushed'; pane_x?: number; pillar?: number; post?: boolean
  /** Border of a metal side panel with a window in it; or a perforated side. */
  window?: number; side?: 'mesh'
  /** Fans it comes with: front, side (beside the board), bottom, rear, top, angled. */
  ff?: number; fs?: number; fb?: number; fr?: number; ft?: number; fa?: number
  size?: number; rsize?: number
  /** How its fans are lit ('disc+hub', 'conic+octa', 'ring', 'glow', 'plain' …, see Fans in gen_case_detail.py), the words on
   *  their hubs, and their colours 'top>bottom' per place: s side (top down), f front, a angle, b bottom, t top, r rear, or all.
   *  `plain` names the places whose fans are not lit. */
  fan?: string; hub?: string; hubcol?: string; fanframe?: string; blades?: string
  fc?: { s?: string[]; f?: string[]; a?: string[]; b?: string[]; t?: string[]; r?: string[]; all?: string[]; plain?: string }
  tilt?: number
  /** Printed border of the glass in mm: top, bottom, sides. */
  border?: [number, number, number]; bordercol?: string
  /** Ports, one letter each (io_row) and where: top, front (base or chin), brow (top of the front), plinth (side), pane, cut, foot. */
  ports?: string; io?: 'top' | 'front' | 'brow' | 'plinth' | 'pane' | 'cut' | 'foot'; io_x?: number; io_back?: number; io_dz?: number
  /** The right-hand panel's vents, and the perforation used there, at the rear, on the slot covers and on an angled corner. */
  right?: 'plain' | 'strip' | 'low' | 'zones' | 'full' | 'rect' | 'ell'; rpat?: Pattern; rear?: Pattern; cover_pat?: Pattern; apat?: Pattern; sidepat?: Pattern
  /** Finish of the bands above and below the glass. */
  bandpat?: 'brushed' | Pattern; brushed?: string
  /** A PSU box that ends this far (0..1 of the depth) behind the front. */
  sgap?: number
  /** Words on the case: [text, place, height in mm]; '#rrggbb|text' colours them. */
  prints?: [string, string, number?][]
  /** Small signature parts, and a limited edition's motif. */
  extras?: string[]; art?: 'comet' | 'circuit' | 'paws'
  feet?: 'block' | 'round' | 'wide' | 'skid' | 'none' | 'loop' | 'puck' | 'leg' | 'plate' | 'bar' | 'blade'; feet_h?: number
  handle?: 'bars' | 'rails'
  screen?: 'corner' | 'matrix' | 'inner' | 'front' | 'mirror' | 'mini' | 'temp'
  /** Lit lines: edge, plinth, gap, under, corner, frame (comma separated). */
  rgb?: string
  shelf?: boolean; stage?: number; spotlights?: boolean; emblem?: boolean
  psu?: 'top'; rad?: 'top' | 'bottom' | 'front' | 'left' | 'right'; front_gap?: number
  body?: string; inner?: string; trim?: string; front_col?: string; wood?: string; wood2?: string; glow?: string
  /** Differences of the black version alone, where white ones share the entry. */
  dark?: CaseShape
  /** A shape of its own in gen_case_custom.py: a whole case, or a kit over the general one, raised by `lift` metres. */
  custom?: 'ex5'; kit?: string; lift?: number
  /** The hues (0..1) its lights run between, for custom shapes. */
  hues?: [number, number]
  /** The real size in mm (D, W, H) where the shop's spec gives the carton's. */
  dims?: [number, number, number]
}

const pano: CaseShape = { front: 'glass', top: 'mesh' }

// Light colours, top > bottom of a fan
const [CYAN, BLUE, PINKL, PURPLE, ORANGE, YELLOW, GREEN, RED] = ['#35dcff', '#3f6bff', '#ff4fb0', '#a24bff', '#ff8a2c', '#ffe14a', '#4fe88a', '#ff3a4c']
const two = (a: string, b: string) => `${a}>${b}`
/** Corsair's RS and LX fans in its photos: cool at the top of the column, warm at the bottom. */
const CORSAIR = [two('#4fc8ff', '#ff6ad5'), two('#ff5fb0', '#ff8a3c'), two(ORANGE, YELLOW)]
const RS: CaseShape = { fan: 'disc', fc: { s: CORSAIR, f: CORSAIR, b: [two(ORANGE, YELLOW), two(RED, PINKL), two(CYAN, BLUE)], r: [two('#ff6ad5', '#4fc8ff')] } }
const LX: CaseShape = { ...RS, fan: 'disc+ring+bars' }
const PASTEL = [two('#8fb4ff', '#ff9ad8'), two('#ff9ad8', '#ffd48a'), two('#a8f0c0', '#8fd8ff')]
const SHOP: CaseShape = { hub: 'iHAVECPU', border: [14, 20, 14] }
const CRYSTAL: CaseShape = {
  lay: 'dual', ...pano, ...SHOP, corner: ['cut', [0.060, 0.085]], fan: 'conic+octa+bars+hub', glow: '#a8f03c', fr: 1, lip: 0.022, feet: 'wide', feet_h: 0.022, right: 'strip', rear: 'hex',
  prints: [['iHAVECPU', 'cut', 7]], ports: 'u u u a a r S',
}
const R_SERIES: CaseShape = {
  plinth: 'solid', io: 'plinth', ports: 'u u o S S', window: 0.016, feet: 'round', ff: 3, hub: 'iHAVECPU', right: 'plain', rear: 'sq', radius: 0.014,
  prints: [['iHAVECPU', 'side', 9]],
}
const HYTE: CaseShape = {
  lay: 'dual', ...pano, corner: ['cut', [0.085, 0.085]], crown: 0.040, lip: 0.040, border: [9, 9, 9], feet: 'bar', io: 'cut', ports: 'S c u u a', top: 'long', right: 'ell', rear: 'slant',
  cover_pat: 'slot', extras: ['ribbons', 'hyteplate'],
}
const HS: CaseShape = {
  ...pano, corner: ['round', 0.020], crown: 0.062, lip: 0.040, border: [3, 3, 7], top: 'long', right: 'full', rpat: 'long', rear: 'vslot', feet: 'bar', ports: 'S c u u a', extras: ['pull', 'lowslots', 'fantray'],
}
const VISION: CaseShape = {
  lay: 'dual', ...pano, border: [3, 10, 3], crown: 0.008, lip: 0.014, top: 'glass', pane: 'brushed', io: 'foot', ports: 'a c u u', feet: 'wide', feet_h: 0.022, rear: 'hex', extras: ['brackets'],
}
const TOWER: CaseShape = {
  lay: 'tower', corner: ['cut', [0.075, 0.062]], plinth: 'tt', border: [5, 5, 0], ports: 'P a a u u c', sidepat: 'pill', rear: 'hex', prints: [['Tt', 'basefront', 11]],
}
const TOWER6: CaseShape = { ...TOWER, corner: ['cut', [0.080, 0.062]], ports: 'c a a r P u u u u' }
const NZXT: CaseShape = { ...pano, border: [3, 3, 3], io: 'front', ports: 'P u u c a', rear: 'slant', cover_pat: 'slant', feet: 'leg', feet_h: 0.026 }
const WARM = [two('#4f7bff', PURPLE), two(PINKL, '#ff7aa0'), two(ORANGE, YELLOW)]
const OCYPUS: CaseShape = { fan: 'conic+hub', hub: 'O', rear: 'hex' }

const SHAPES: [RegExp, CaseShape][] = [
  // ASUS
  [/A31 PLUS/, { ...pano, plinth: 'ribs', fan: 'ring', hub: 'ASUS', fs: 3, fr: 1, io: 'front', ports: 'S a u u c', border: [20, 13, 13], feet: 'wide', rear: 'bigsq', cover_pat: 'slot', prints: [['ASUS × iHAVE~CPU', 'side', 8]] }],
  [/PROART PA401/, { front: 'wood', wood: '#1e1613', wood2: '#251b17', wrap: 0.030, pitch: 0.019, slat: 0.012, chin: 0.030, brow: 0.026, ff: 2, size: 0.16, fr: 1, feet: 'round', radius: 0.024, border: [20, 20, 20], ports: 'P u u c a P', fan: 'plain', right: 'plain', prints: [['ProArt', 'side', 11], ['#c79a45|ProArt', 'chin', 6]] }],
  [/HYPERION/, { kit: 'hyperion', lift: 0.022, dims: [560, 232, 590], front: 'slats', pitch: 0.017, slat: 0.006, frame: 0.010, ff: 3, size: 0.14, fr: 1, feet: 'none', chin: 0.03, brow: 0.03, fan: 'plain', rear: 'slant', top: 'vslot' }],
  [/STRIX HELIOS/, { kit: 'helios', front: 'tinted', dims: [520, 242, 570], trim: '#b9bdc2', body: '#c9ccd0', inner: '#e4e6e9', ff: 3, size: 0.14, fr: 1, feet: 'wide', frame: 0.018, fan: 'plain', border: [8, 8, 8], prints: [['REPUBLIC OF GAMERS', 'shroud', 9]] }],
  [/GT302/, { front: 'mesh', ff: 3, size: 0.14, fr: 1, frame: 0.018, brow: 0.030, io: 'brow', ports: 'u u S r a c', feet: 'wide', trim: '#8b8f96', chin: 0.030, fan: 'disc', fc: { all: [two('#8fe4ff', '#3f8bff')] }, hub: 'TUF', right: 'full', rpat: 'sq', rear: 'bigsq', border: [12, 12, 12], prints: [['TUF GAMING', 'panelow', 9]] }],
  [/GT501/, { kit: 'gt501', dims: [515, 245, 522], front: 'solid', front_col: '#eef0f2', body: '#e9ebee', inner: '#eceef0', trim: '#1b1c1f', ff: 3, fr: 1, feet: 'wide', fan: 'plain', fanframe: '#1b1c1f', blades: '#232529' }],
  // Cooler Master
  [/ELITE 600/, { lay: 'dual', ...pano, corner: ['round', 0.026], fan: 'square+bars+hub', fs: 3, fb: 3, fr: 1, crown: 0.022, lip: 0.022, feet: 'round', border: [4, 4, 6], top: 'big', right: 'full', rpat: 'hex' }],
  [/HAF II/, { front: 'slats', xbars: 0.016, pitch: 0.013, slat: 0.004, ff: 2, size: 0.2, fr: 1, rsize: 0.14, frame: 0.016, brow: 0.034, io: 'brow', ports: 'P r a u u c', feet: 'block', dims: [540, 260, 560], body: '#222327', trim: '#5d6066', inner: '#26272b', border: [14, 14, 14], fan: 'plain' }],
  [/STAGE LCD/, { kit: 'masterframe', lay: 'dual', ...pano, stage: 0.13, crown: 0.055, lip: 0.055, screen: 'front', spotlights: true, feet: 'puck', corner: ['round', 0.03], border: [6, 6, 6], io: 'front', ports: 'P c u u a', prints: [['COOLER MASTER', 'crown', 8]] }],
  [/STAGE MIRROR/, { kit: 'masterframe', lay: 'dual', ...pano, stage: 0.13, crown: 0.055, lip: 0.055, screen: 'mirror', spotlights: true, feet: 'puck', corner: ['round', 0.03], border: [6, 6, 6], io: 'front', ports: 'P c u u a', prints: [['COOLER MASTER', 'crown', 8]] }],
  [/Q300L/, { front: 'holes', top: 'holes', border: [20, 22, 18], dark: { body: '#45474b', front_col: '#5b5d61', bordercol: '#101113', inner: '#1d1e21' }, fr: 0, io: 'front', ports: 'c u H u a', chin: 0.034, frame: 0.010, radius: 0.016, feet: 'round', right: 'plain', rear: 'hex' }],
  [/QUBE 340/, { front: 'holes', top: 'holes', border: [20, 22, 18], dark: { body: '#45474b', front_col: '#5b5d61', bordercol: '#101113', inner: '#1d1e21' }, fr: 0, io: 'front', ports: 'c u H u a', chin: 0.034, frame: 0.010, radius: 0.016, feet: 'round', handle: 'bars', dims: [386, 230, 392], right: 'plain' }],
  // Corsair
  [/2800X/, { ...pano, ...RS, fs: 3, feet: 'wide', top: 'slots', lip: 0.014, border: [16, 24, 16], sgap: 0.30, rear: 'tri', right: 'strip', rpat: 'tri', prints: [['CORSAIR', 'front', 10], ['CORSAIR', 'tray', 9]] }],
  [/3500X.*LX/, { ...pano, ...LX, fs: 3, feet: 'wide', top: 'tri', lip: 0.014, border: [16, 24, 16], sgap: 0.30, rear: 'tri', right: 'strip', rpat: 'tri', prints: [['CORSAIR', 'front', 10], ['CORSAIR', 'tray', 9]] }],
  [/3500X/, { ...pano, ...RS, fs: 3, feet: 'wide', top: 'tri', lip: 0.014, border: [16, 24, 16], sgap: 0.30, rear: 'tri', right: 'strip', rpat: 'tri', prints: [['CORSAIR', 'front', 10], ['CORSAIR', 'tray', 9]] }],
  [/3200D/, { ...RS, front: 'chevron', ff: 3, frame: 0.012, chin: 0.04, brow: 0.030, feet: 'loop', io: 'brow', ports: 'P a u u c', border: [18, 18, 18], rear: 'tri', right: 'plain', top: 'tri', extras: ['gpubar'], prints: [['CORSAIR', 'chin', 8]] }],
  [/AIR 5400.*LX/, { lay: 'dual', ...pano, ...LX, corner: ['round', 0.030], pane: 'tri', fb: 3, crown: 0.024, lip: 0.026, border: [4, 4, 6], feet: 'loop', rear: 'tri', right: 'low', rpat: 'tri', top: 'tri', extras: ['deflector'], prints: [['CORSAIR', 'basefront', 7]] }],
  [/AIR 5400/, { lay: 'dual', ...pano, ...RS, corner: ['round', 0.030], pane: 'tri', fb: 3, crown: 0.024, lip: 0.026, border: [4, 4, 6], feet: 'loop', rear: 'tri', right: 'low', rpat: 'tri', top: 'tri', extras: ['deflector'], prints: [['CORSAIR', 'basefront', 7]] }],
  [/4000D WOOD/, { ...RS, front: 'wood', pitch: 0.0185, slat: 0.0115, chin: 0.038, io: 'front', ports: 'P a u u c', ff: 3, fr: 1, frame: 0.022, feet: 'none', feet_h: 0.018, rear: 'tri', top: 'tri', right: 'plain', border: [10, 10, 10], fc: { f: CORSAIR, plain: 'r' }, extras: ['surround', 'gpubar'] }],
  [/FRAME 4000D TEMPERED/, { front: 'tri', chin: 0.038, io: 'front', ports: 'P a u u c', frame: 0.022, feet: 'none', feet_h: 0.018, plinth: 'tri', rear: 'tri', top: 'tri', right: 'plain', border: [10, 10, 10], extras: ['surround', 'gpubar'] }],
  [/FRAME 4000D/, { ...RS, front: 'tri', chin: 0.038, io: 'front', ports: 'P a u u c', ff: 3, frame: 0.022, feet: 'none', feet_h: 0.018, plinth: 'tri', rear: 'tri', top: 'tri', right: 'plain', border: [10, 10, 10], extras: ['surround', 'gpubar'] }],
  [/FRAME 4500X.*LX/, { ...pano, ...LX, corner: ['round', 0.028], fs: 3, crown: 0.03, lip: 0.030, io: 'front', ports: 'P a u u c', border: [10, 4, 6], feet: 'block', top: 'vribs', right: 'strip', rpat: 'vribs', rear: 'tri', prints: [['CORSAIR', 'tray', 9]] }],
  [/FRAME 4500X/, { ...pano, ...RS, corner: ['round', 0.028], fs: 3, crown: 0.03, lip: 0.030, io: 'front', ports: 'P a u u c', border: [10, 4, 6], feet: 'block', top: 'vribs', right: 'strip', rpat: 'vribs', rear: 'tri', prints: [['CORSAIR', 'tray', 9]] }],
  [/WARTHOG/, { kit: 'warthog', lift: 0.045, dims: [490, 262, 452], front: 'hex', frame: 0.026, radius: 0.012, ff: 2, size: 0.14, fr: 1, window: 0.030, io: 'front', ports: 'P S a u u c', chin: 0.055, brow: 0.045, feet: 'none', fan: 'plain', rear: 'tri', right: 'strip', rpat: 'tri' }],
  // DeepCool, Gigabyte
  [/CH170/, { lay: 'chimney', front: 'glass', side: 'mesh', plinth: 'solid', screen: 'temp', glow: '#59d8e6', rad: 'left', front_gap: 0.012, feet: 'none', io: 'pane', io_x: 0.11, ports: 'S v v c a', pane_x: 0.02, pane: 'sq', extras: ['leftpillar'], right: 'full', rpat: 'sq', rear: 'sq', border: [6, 6, 6], top: 'sq' }],
  [/C102 GLASS/, { front: 'fine', ff: 2, fr: 1, frame: 0.024, chin: 0.034, feet: 'wide', border: [14, 20, 14], ports: 'P a u u c', right: 'strip', rear: 'hex', fan: 'plain', prints: [['GIGABYTE', 'post', 8], ['GIGABYTE', 'side', 8]] }],
  [/C103 GLASS/, { front: 'slats', pitch: 0.011, slat: 0.0042, ff: 3, fr: 1, frame: 0.010, chin: 0.008, brow: 0.026, radius: 0.016, feet: 'wide', fan: 'disc', fc: { all: [two('#2fe0ff', PURPLE)] }, border: [14, 18, 14], right: 'plain', prints: [['GIGABYTE', 'panetop', 7]] }],
  [/C500 PANORAMIC/, { ...pano, fs: 3, fr: 1, feet: 'wide', lip: 0.016, dims: [437, 230, 480], fan: 'disc+ring', fc: { all: [two('#3fe6d8', ORANGE)] }, hub: 'GIGABYTE', border: [14, 24, 14], rear: 'sq', rpat: 'sq', prints: [['GIGABYTE', 'front', 9], ['C500P', 'shroud', 12]] }],
  // HAVN
  [/BF 360/, { front: 'slats', pitch: 0.0235, slat: 0.0175, front_col: '#beb2a8', trim: '#beb2a8', ff: 2, size: 0.18, fr: 1, rsize: 0.14, plinth: 'solid', crown: 0.03, feet: 'bar', frame: 0.008, chin: 0.026, inner: '#e9e6e2', fan: 'plain', top: 'long', right: 'low', rpat: 'long', rear: 'long', extras: ['pull'], border: [6, 6, 8], prints: [['HAVN', 'chin', 9]] }],
  [/HS360/, { ...HS, prints: [['HAVN', 'crown', 10]] }],
  [/HS420.*VGPU/, { ...HS, extras: ['pull', 'lowslots', 'fantray', 'ribbons'], prints: [['HAVN', 'crown', 10]] }],
  [/HS420/, { ...HS, prints: [['HAVN', 'crown', 10]] }],
  // HYTE
  [/X50 TG/, { kit: 'x50', front: 'solid', psu: 'top', rad: 'front', radius: 0.05, frame: 0.004, chin: 0.004, brow: 0.004, window: 0.020, feet: 'skid', right: 'full', rpat: 'fine', rear: 'fine', border: [8, 8, 8] }],
  [/Y50/, { ...HYTE, crown: 0.018, fan: 'conic', fs: 3, fr: 1, feet: 'none', extras: ['hyteplate'], right: 'full', rpat: 'long' }],
  [/Y60/, { ...HYTE, corner: ['cut', [0.080, 0.080]], crown: 0.055, lip: 0.045, fan: 'plain', fr: 1, fb: 2 }],
  [/Y70 14\.9/, { ...HYTE, screen: 'corner' }],
  [/SUISEI/, { ...HYTE, art: 'comet', body: '#22318f', inner: '#14182e', trim: '#22318f', prints: [['#d8b25a|HYTE', 'crown', 13]] }],
  [/FIREFLY/, { ...HYTE, art: 'circuit', body: '#a9b5b3', inner: '#2f8f86', trim: '#39b8a6', bordercol: '#135a54', prints: [['#12635a|FIREFLY', 'crown', 12]] }],
  [/Y70/, { ...HYTE }],
  // ID-Cooling
  [/VIEW 500/, { lay: 'dual', ...pano, fan: 'conic+hub', hub: 'ID', fs: 2, fr: 1, pane: 'vribs', io: 'pane', ports: 'S v v a', feet: 'wide', feet_h: 0.022, border: [10, 14, 10], rear: 'dot', rpat: 'dot', right: 'zones', prints: [['ID-COOLING', 'panelow', 8]] }],
  [/WARE 300/, { front: 'slats', pitch: 0.0078, slat: 0.0032, ff: 3, fr: 1, fan: 'plain', feet: 'round', frame: 0.014, brow: 0.028, io: 'brow', ports: 'a b S u u', border: [10, 10, 10], right: 'plain' }],
  // iHAVECPU
  [/CRYSTAL Z6 MINI|CRYSTAL Z6M/, { ...CRYSTAL, fs: 2 }],
  [/CRYSTAL Z6/, { ...CRYSTAL, fs: 3 }],
  [/CRYSTAL Z9/, { ...CRYSTAL, corner: undefined, fs: 3, top: 'glass', pane_x: 0.80, prints: [['iHAVECPU', 'front', 9]] }],
  [/G390/, { ...pano, ...SHOP, plinth: 'solid', fan: 'conic+hub', fs: 2, fr: 1, io: 'plinth', ports: 'u a b o P', feet: 'wide', crown: 0.014, rear: 'hex', prints: [['iHAVECPU', 'side', 10], ['iHAVECPU', 'front', 9]] }],
  [/GLACIER V2|GLACIER 2/, { ...pano, ...SHOP, fan: 'conic+hub', fs: 3, fr: 1, post: true, rcorner: ['cut', [0.018, 0.018]], feet: 'wide', lip: 0.02, rear: 'hex', prints: [['iHAVECPU', 'post', 10], ['iHAVECPU', 'side', 10]] }],
  [/GLACIER/, { ...pano, ...SHOP, fan: 'conic+hub', fs: 3, fr: 1, post: true, rcorner: ['cut', [0.018, 0.018]], feet: 'wide', lip: 0.02, rear: 'hex', prints: [['iHAVECPU', 'post', 10], ['iHAVECPU', 'shroud', 30]] }],
  [/IHC 102 WOOD/, { front: 'wood', pitch: 0.021, slat: 0.0105, ff: 2, fr: 1, fan: 'disc', fc: { all: [two('#ffd23c', '#ff9a2c')] }, hub: 'iHAVECPU', io: 'front', ports: 'a v v v a o P', chin: 0.055, window: 0.022, plinth: 'solid', radius: 0.014, feet: 'round', right: 'plain', prints: [['iHAVECPU', 'side', 9]] }],
  [/IHC 401TG/, { front: 'tinted', ff: 3, fr: 1, frame: 0.014, fan: 'disc+hub', fc: { f: PASTEL, r: PASTEL }, hub: 'iHAVECPU', feet: 'wide', right: 'plain', rear: 'hex', border: [14, 20, 14], extras: ['fins'], prints: [['iHAVECPU', 'shroud', 26]] }],
  [/IHC R03/, { ...R_SERIES, front: 'slats', backsq: true, pitch: 0.0125, slat: 0.0035, chin: 0.012, fan: 'ring+hub' }],
  [/IHC R06/, { ...R_SERIES, front: 'fine', dome: 0.010, chin: 0.014, fan: 'disc', fc: { f: [two('#ffe89a', '#ffb0d8'), two('#ffb0d8', '#9fe8e0'), two('#9fe8e0', '#ffe89a')] } }],
  [/IHC R09/, { ...pano, ...SHOP, border: [4, 6, 10], corner: ['round', 0.022], plinth: 'solid', fan: 'disc+hub', fc: { all: [two('#ff8fd0', '#ffe27a'), two('#ffe27a', '#8ff0b0')] }, fr: 1, ft: 2, io: 'plinth', ports: 'u u a S', feet: 'round', crown: 0.030, shelf: true, right: 'plain', prints: [['iHAVECPU', 'side', 9]] }],
  [/IHC R30/, { ...R_SERIES, front: 'pills', slots_n: 8, chin: 0.016, brow: 0.016, frame: 0.016, fan: 'disc', fc: { f: [two(YELLOW, GREEN), two('#3fe0d0', BLUE), two(PURPLE, PINKL)] } }],
  [/INFINITY/, { lay: 'dual', ...pano, ...SHOP, fan: 'conic+hub', fs: 3, feet: 'puck', pane_x: 0.80, rear: 'dot', right: 'zones', ports: 'u u P', prints: [['iHAVECPU', 'pane', 11]] }],
  [/K609/, { ...pano, ...SHOP, fan: 'conic+octa+hub', fs: 3, fr: 1, feet: 'wide', lip: 0.016, sgap: 0.28, ports: 'H u u c a', rear: 'hex', prints: [['iHAVECPU', 'side', 10], ['iHAVECPU', 'front', 9]] }],
  [/OA01/, { ...pano, ...SHOP, border: [10, 14, 12], plinth: 'mesh', plinth_span: [0.55, 0.94], fan: 'square', blades: '#8c9097', hubcol: '#b9bdc2', fr: 1, ft: 2, io: 'plinth', ports: 'c b u a P', feet: 'block', crown: 0.045, right: 'plain', rear: 'dot', prints: [['iHAVECPU', 'side', 9]] }],
  [/PRISMA/, { ...pano, ...SHOP, plinth: 'ribs', fan: 'disc', fc: { all: [two(PINKL, CYAN), two(CYAN, YELLOW), two(YELLOW, PINKL)] }, fs: 2, fr: 1, feet: 'block', rgb: 'plinth', rear: 'sq', rpat: 'sq', right: 'strip', prints: [['iHAVECPU', 'side', 9], ['iHAVECPU', 'front', 9]] }],
  // Lian Li
  [/O11 VISION COMPACT/, { ...VISION, right: 'zones' }],
  [/O11 VISION M DIGITAL/, { ...VISION, extras: ['brackets', 'upperband'], crown: 0.010, screen: 'inner', right: 'rect' }],
  [/O11 VISION M/, { ...VISION, extras: ['brackets', 'upperband'], crown: 0.010, right: 'rect' }],
  [/O11D MINI/, { lay: 'dual', ...pano, crown: 0.016, lip: 0.026, border: [5, 5, 8], feet: 'wide', io: 'foot', ports: 'a u u c H', top: 'brick', pane: 'brick', right: 'rect', rpat: 'brick', rear: 'brick' }],
  [/VECTOR U100/, { ...pano, kit: 'u100r', corner: ['round', 0.024], plinth: 'solid', crown: 0.036, border: [3, 3, 5], fan: 'disc', fc: { all: [two('#a8e4ff', '#6fc4ff')] }, glow: '#9fdcf2', dark: { fc: { all: [two('#3df0e0', '#1fb8d8')] }, glow: '#35d6c4' }, hub: 'LIAN LI', fr: 1, fb: 2, rgb: 'gap,frame', io: 'plinth', ports: 'u u c a H', io_dz: -0.018, feet: 'none', rear: 'vslot', prints: [['LIAN LI', 'basefront', 9]] }],
  // Montech
  [/KING 15|KING 45/, { ...pano, corner: ['round', 0.020], plinth: 'solid', pane_x: 0.74, pane: 'brushed', fan: 'disc+hub', fc: { all: [two('#ff4fd0', '#5f6bff')] }, hub: 'MONTECH', fb: 3, fr: 1, rgb: 'corner', io: 'front', ports: 'S r a v v c', border: [3, 3, 6], feet: 'wide', rear: 'sq', right: 'strip', rpat: 'fine', prints: [['MONTECH', 'tray', 8]] }],
  [/SKY TWO/, { ...pano, plinth: 'band', dark: { front_col: '#5a5d61' }, fan: 'square', fs: 2, fr: 1, fb: 1, feet: 'wide', crown: 0.03, border: [5, 8, 12], rear: 'hex', right: 'strip', prints: [['MONTECH', 'tray', 8]] }],
  // MSI
  [/PANO 100R/, { lay: 'dual', ...pano, corner: ['cut', [0.050, 0.060]], fan: 'glow', fc: { all: [two('#ff8fe0', '#6f9bff')] }, fs: 3, fr: 1, lip: 0.030, feet: 'wide', io: 'plinth', ports: 'c u u a S', border: [6, 8, 8], dims: [444, 290, 455], top: 'slots', right: 'full', rpat: 'slot', rear: 'sq', prints: [['MSI', 'front', 11]] }],
  [/PANO M100R/, { ...pano, corner: ['cut', [0.045, 0.055]], fan: 'glow', fc: { all: [two('#ff8fe0', '#6f9bff')] }, fs: 3, fr: 1, lip: 0.028, feet: 'wide', io: 'plinth', ports: 'c u u a S', border: [6, 8, 8], right: 'zones', rpat: 'slot', rear: 'sq', prints: [['MSI', 'front', 11]] }],
  [/PANO 110R/, { ...pano, plinth: 'mesh', fan: 'disc', fc: { all: [two('#e9ff6a', '#b4f05a')] }, fs: 3, fr: 1, io: 'plinth', ports: 'P a u u c', feet: 'wide', rgb: 'under', border: [6, 8, 10], right: 'strip', rpat: 'fine', rear: 'hex', prints: [['MSI', 'basefront', 11]] }],
  [/PANO 130R/, { ...pano, corner: ['round', 0.018], plinth: 'slant', plinth_span: [0.34, 0.94], fan: 'glow', fc: { all: [two('#fff7a0', '#ffe05a')] }, fs: 3, fr: 1, io: 'plinth', ports: 'P r a c u u', border: [4, 4, 8], feet: 'wide', top: 'lattice', right: 'full', rpat: 'fine', rear: 'sq', prints: [['MSI', 'basefront', 11]] }],
  [/GUNGNIR/, { front: 'fine', dome: 0.014, ff: 3, fr: 1, window: 0.016, frame: 0.008, chin: 0.016, brow: 0.026, feet: 'wide', fan: 'disc', fc: { f: PASTEL, r: PASTEL }, right: 'plain', extras: ['stand'], prints: [['MSI', 'chin', 9]] }],
  [/VIXTA/, { ...pano, kit: 'vixta', corner: ['round', 0.018], plinth: 'solid', fan: 'disc', fc: { all: [two('#5f7bff', '#ff5fd0')] }, fs: 2, size: 0.14, fr: 1, io: 'plinth', feet: 'none', border: [4, 4, 8], right: 'plain' }],
  // NZXT
  [/H3 FLOW/, { front: 'fine', fan: 'disc', fc: { f: [two('#ffa070', '#ff7ab8'), two('#b08aff', '#5fd8ff')], plain: 'r' }, ff: 2, size: 0.14, fr: 1, plinth: 'mesh', feet: 'leg', feet_h: 0.022, frame: 0.008, chin: 0.026, border: [4, 4, 4], right: 'plain', prints: [['NZXT', 'chin', 8]] }],
  [/H5 FLOW/, { front: 'fine', fan: 'disc', fc: { f: [two(PINKL, PURPLE), two(PURPLE, BLUE), two(BLUE, CYAN)], plain: 'r' }, ff: 3, fr: 1, plinth: 'mesh', feet: 'leg', feet_h: 0.022, frame: 0.008, chin: 0.026, border: [4, 4, 4], right: 'low', prints: [['NZXT', 'chin', 8]] }],
  [/H5 RGB/, { ...NZXT, corner: ['round', 0.020], plinth: 'vribs', plinth_span: [0.24, 0.88], fan: 'disc', fc: { b: [two(ORANGE, YELLOW), two(PINKL, '#ff7aa0'), two(BLUE, PINKL)], plain: 'r' }, fb: 3, fr: 1, extras: ['underglow'], prints: [['NZXT', 'base', 12], ['NZXT', 'tray', 9]] }],
  [/NZXT H5/, { ...NZXT, corner: ['round', 0.020], plinth: 'vribs', plinth_span: [0.24, 0.88], prints: [['NZXT', 'base', 12], ['NZXT', 'tray', 9]] }],
  [/H6 FLOW/, { lay: 'dual', ...NZXT, rcorner: ['cut', [0.086, 0.086]], rcorner_mesh: true, fan: 'plain', fa: 3, lip: 0.034, ports: 'a c u u P', feet: 'wide', feet_h: 0.022, rear: 'hex', cover_pat: 'slot', right: 'low', prints: [['NZXT', 'base', 10]] }],
  [/H6 RGB/, { lay: 'dual', ...NZXT, corner: ['round', 0.018], rcorner: ['cut', [0.086, 0.086]], rcorner_mesh: true, apat: 'vslot', fan: 'disc', fc: { a: [two(ORANGE, '#ff7a5a'), two(PINKL, PURPLE), two(PURPLE, BLUE)], b: [two(ORANGE, YELLOW), two(PINKL, ORANGE), two(PURPLE, PINKL)], r: [two(ORANGE, PINKL)] }, fa: 3, fb: 3, fr: 1, lip: 0.038, right: 'full', rpat: 'vribs', extras: ['underglow'], prints: [['NZXT', 'base', 12], ['NZXT', 'right', 12]] }],
  [/NZXT H6/, { lay: 'dual', ...NZXT, corner: ['round', 0.018], rcorner: ['cut', [0.086, 0.086]], rcorner_mesh: true, apat: 'vslot', lip: 0.038, right: 'full', rpat: 'vribs', prints: [['NZXT', 'base', 12], ['NZXT', 'right', 12]] }],
  [/H7 RGB/, { ...NZXT, corner: ['round', 0.028], top: 'glass', fan: 'disc', fc: { s: WARM, b: [two(ORANGE, YELLOW), two(PINKL, ORANGE), two(BLUE, PURPLE)], r: [two(PINKL, YELLOW)] }, fs: 3, fb: 3, size: 0.14, fr: 1, rsize: 0.14, lip: 0.046, tilt: 0.12, right: 'strip', extras: ['underglow'], prints: [['NZXT', 'base', 13], ['NZXT', 'right', 12]] }],
  [/NZXT H7/, { ...NZXT, corner: ['round', 0.028], top: 'glass', lip: 0.046, right: 'strip', prints: [['NZXT', 'base', 13], ['NZXT', 'right', 12]] }],
  [/S5 RGB/, { ...pano, plinth: 'mesh', fan: 'disc', fc: { s: [two('#4fdcff', PINKL), two(PINKL, '#ff7aa0'), two(ORANGE, YELLOW)], r: [two(PINKL, CYAN)], b: [two(PURPLE, CYAN)] }, fs: 3, fb: 1, fr: 1, io: 'front', ports: 'P v v c a', border: [6, 8, 10], feet: 'wide', rear: 'hex', right: 'strip', rpat: 'fine', prints: [['NZXT', 'base', 12], ['NZXT', 'right', 12]] }],
  // Ocypus
  [/IOTA C50/, { lay: 'dual', ...pano, ...OCYPUS, corner: ['round', 0.038], fs: 2, fr: 1, crown: 0.020, lip: 0.018, border: [5, 5, 10], feet: 'wide', screen: 'mini', right: 'zones' }],
  [/IOTA C70/, { lay: 'dual', ...pano, ...OCYPUS, corner: ['round', 0.038], fs: 3, fr: 1, crown: 0.020, lip: 0.018, border: [5, 5, 10], feet: 'wide', screen: 'mini', right: 'zones' }],
  [/SIGMA C50/, { lay: 'chimney', front: 'glass', ...OCYPUS, side: 'mesh', corner: ['round', 0.030], plinth: 'solid', ft: 2, rgb: 'gap', glow: '#7f9bff', io: 'front', ports: 'P r u u a c', feet: 'none', pillar: 0.012, border: [4, 4, 6], top: 'vribs', right: 'full', rpat: 'dot', extras: ['copper'] }],
  [/GAMMA C50/, { front: 'dot', fan: 'plain', ff: 3, fr: 1, frame: 0.014, chin: 0.036, radius: 0.016, feet: 'round', border: [14, 20, 14], right: 'plain', prints: [['Ocypus × iHAVE~CPU', 'chin', 9], ['Ocypus × iHAVE~CPU', 'side', 9]] }],
  [/GAMMA C52/, { ...pano, ...OCYPUS, fs: 2, fr: 1, feet: 'puck', lip: 0.020, border: [16, 24, 16], sgap: 0.28, right: 'strip', rpat: 'dot', prints: [['iHAVE~CPU', 'side', 10], ['Ocypus × iHAVE~CPU', 'front', 9]] }],
  [/GAMMA C72/, { ...pano, ...OCYPUS, fs: 3, fr: 1, feet: 'puck', lip: 0.020, border: [16, 24, 16], sgap: 0.28, right: 'strip', rpat: 'dot', prints: [['iHAVE~CPU', 'side', 10], ['Ocypus × iHAVE~CPU', 'front', 9]] }],
  [/DELTA C40/, { front: 'fine', fan: 'plain', ff: 2, size: 0.14, fr: 1, chin: 0.058, chin_wood: true, io: 'front', ports: 'P w w c a', window: 0.012, radius: 0.012, feet: 'round', right: 'zones', rpat: 'dot', prints: [['iHAVECPU', 'side', 8]] }],
  // Phanteks
  [/EVOLV X2 D-RGB/, { ...pano, crown: 0.058, lip: 0.058, bandpat: 'brushed', brushed: '#a3a9b6', feet: 'plate', trim: '#b7bcc6', body: '#dfe2ea', inner: '#e9ebf2', border: [3, 3, 14], io: 'plinth', ports: 'a u u c', top: 'vribs', rear: 'vslot', rgb: 'corner', prints: [['PHANTEKS', 'base', 8]] }],
  [/EVOLV X2 MATRIX/, { ...pano, crown: 0.058, lip: 0.058, bandpat: 'weave', dark: { front_col: '#3d3f45' }, feet: 'plate', screen: 'matrix', border: [3, 3, 14], io: 'front', ports: 'a u u c', io_x: 0.2, top: 'vribs', rear: 'vslot' }],
  [/EX5 MAX/, { custom: 'ex5', fs: 3, hues: [0.14, -0.16] }],
  [/EX5 PLUS/, { custom: 'ex5', fs: 3, hues: [0.8, 0.5] }],
  // Segotep, Thermaltake, Tryx, Zotac
  [/MEOW/, { ...pano, plinth: 'band', feet: 'wide', body: '#f2f2f4', inner: '#f1f1f3', trim: '#ffffff', crown: 0.034, border: [14, 14, 18], art: 'paws', rear: 'hex', bordercol: '#f08a2c', prints: [['#ffffff|MEOW SHINE UP YOUR STYLE', 'front', 7]] }],
  [/CAPO X/, { lay: 'dual', ...pano, corner: ['round', 0.018], pane: 'fine', crown: 0.018, lip: 0.034, border: [3, 3, 6], io: 'foot', ports: 'P a c u u', feet: 'wide', right: 'full', rpat: 'fine', extras: ['second'], prints: [['Tt', 'panelow', 14]] }],
  [/TOWER 300 \(BLACK/, { ...TOWER }],
  [/TOWER 300 \(MATCHA/, { ...TOWER, body: '#a3b18f', inner: '#e05aa6', trim: '#a3b18f' }],
  [/TOWER 300 \(PEACH/, { ...TOWER, body: '#f7b58d', inner: '#7f9ee0', trim: '#f7b58d' }],
  [/TOWER 300 \(SNOW/, { ...TOWER }],
  [/TOWER 300 \(TURQ/, { ...TOWER, body: '#6cc4cf', inner: '#26282c', trim: '#6cc4cf' }],
  [/TOWER 600 \(BUTTER/, { ...TOWER6, body: '#f5c02e', inner: '#8c3b26', trim: '#f5c02e' }],
  [/TOWER 600 \(LIGHT/, { ...TOWER6, body: '#3ea62f', inner: '#e8e8ea', trim: '#3ea62f' }],
  [/TOWER 600 \(MATCHA/, { ...TOWER6, body: '#c3cbb0', inner: '#26282c', trim: '#c3cbb0' }],
  [/TOWER 600/, { ...TOWER6 }],
  [/VIEW 270/, { ...pano, plinth: 'band', fan: 'disc', fc: { all: [two(BLUE, PINKL), two(PINKL, GREEN), two(GREEN, BLUE)] }, hub: 'Tt', fs: 2, fr: 1, feet: 'round', border: [6, 8, 10], rear: 'dot', right: 'strip', prints: [['thermaltake', 'base', 9]] }],
  [/FLOVA F50/, { front: 'weave', fan: 'plain', ff: 3, fr: 1, plinth: 'weave', io: 'plinth', ports: 'a c u u', frame: 0.014, chin: 0.03, radius: 0.012, feet: 'wide', border: [12, 12, 12], right: 'strip', rpat: 'sq', extras: ['pulldown', 'ribpost'] }],
  [/LUCA L70/, { ...pano, corner: ['cut', [0.040, 0.050]], psu: 'top', rad: 'bottom', lip: 0.026, border: [3, 3, 5], feet: 'blade', feet_h: 0.026, top: 'lattice', bandpat: undefined, io: 'front', ports: 'a c u u u u', right: 'rect', rpat: 'slant', prints: [['TRYX', 'base', 10]] }],
  [/ZOTAC GAMING ALLOY/, { front: 'diag', fan: 'plain', trim: '#c8923a', ff: 2, fr: 1, frame: 0.012, chin: 0.034, brow: 0.052, feet: 'wide', border: [8, 8, 8], right: 'low', rear: 'hex', hub: 'ZOTAC', prints: [['#d6a04a|ZOTAC GAMING', 'chin', 9]] }],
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
