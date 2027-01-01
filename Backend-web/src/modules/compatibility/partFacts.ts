import { prisma } from '../../lib/prisma'
import type { Prisma } from '../../../generated/prisma'
import { slotOf, type ShopPartCategory } from './categories'

// What the compatibility rules know about one shop product, read straight from
// the database: the Cpu columns and the spec-sheet values admins enter
// (src/lib/specCatalog.ts). Spec values are free text ("LGA 1700", "550 Watt",
// "410mm"), so each fact is parsed from it here; a fact that can't be read is
// left undefined and the rules report it as missing data, never as a pass.

export type BoardSize = 'ITX' | 'MATX' | 'ATX' | 'EATX'
const BOARD_SIZES: BoardSize[] = ['ITX', 'MATX', 'ATX', 'EATX']

export interface PartFacts {
  id: string
  name: string
  /** The build slot it fills (air and liquid coolers both fill `cooling`). */
  category: ShopPartCategory
  /** CPU / motherboard socket, normalised ("LGA1700", "AM5"). */
  socket?: string
  /** RAM: made for notebooks (SO-DIMM), so it fits no desktop board. */
  notebookRam?: boolean
  /** RAM: sticks in the pack. */
  ramSticks?: number
  /** Motherboard: RAM slots. */
  ramSlots?: number
  /** RAM / motherboard memory generation ("DDR5"). */
  memoryType?: string
  /** Motherboard size. */
  boardSize?: BoardSize
  /** Case: the largest motherboard size it takes. */
  maxBoardSize?: BoardSize
  /** Graphics card length, mm. */
  gpuLengthMm?: number
  /** Case: longest graphics card it takes, mm. */
  maxGpuLengthMm?: number
  /** Graphics card: recommended PSU wattage. */
  recommendedPsuW?: number
  /** PSU continuous wattage. */
  psuW?: number
  /** CPU default TDP, W. */
  cpuTdpW?: number
  /** CPU cooler: air or liquid. */
  coolerKind?: 'air' | 'liquid'
  /** CPU cooler: every socket it fits, normalised; may hold patterns like "LGA115X". */
  coolerSockets?: string[]
  /** Air cooler: height, mm (the largest of its dimensions). */
  coolerHeightMm?: number
  /** Air cooler: rated TDP, W. */
  coolerTdpW?: number
  /** Liquid cooler: radiator size class, mm (120, 240, 280, 360...). */
  radiatorMm?: number
  /** Case: tallest air cooler it takes, mm. */
  maxCoolerHeightMm?: number
  /** Case: largest radiator it takes, mm. */
  maxRadiatorMm?: number
  /** Case: the largest radiator each position takes ("Front : 240,360mm / Top : 240mm"). */
  radiatorSpots?: { where: string; maxMm: number }[]
  /** CPU: false when it has no graphics of its own (Intel F/KF, most Ryzen 5000...), so a card is needed for a picture. */
  hasIgpu?: boolean
  /** CPU: the most power it draws under load, W (Intel's maximum turbo power, AMD's package limit). */
  cpuPeakW?: number
  /** RAM: capacity of the whole pack, GB. */
  ramGb?: number
  /** Motherboard: the most RAM it takes, GB. */
  maxMemoryGb?: number
  /** Motherboard: its shorter side, mm. 244 on an ATX board, up to 285 on E-ATX ones. */
  boardDepthMm?: number
  /** Case: the widest E-ATX board it takes, mm, when its sheet says ("E-ATX Up to 277mm width"). */
  maxBoardDepthMm?: number
  /** Motherboard: its plugs are on the back, so the case needs matching cut-outs. */
  backConnect?: boolean
  /** Case: made for back-connect boards. */
  backConnectReady?: boolean
  /** Graphics card: the power plugs it needs. `adapter8` = 8-pin plugs its 16-pin adapter needs. */
  gpuPlugs?: { pin16: number; pin8: number; adapter8: number }
  /** PSU: the graphics-card plugs it has. */
  psuPlugs?: { pin16: number; pin8: number }
  /** PSU: full-size ATX or small SFX / SFX-L. */
  psuSize?: 'ATX' | 'SFX'
  /** Graphics card: size of the radiator that comes with it, mm. */
  gpuRadiatorMm?: number
  /** Graphics card that isn't a normal air-cooled one: a bare water block, or a server card without fans. */
  gpuSpecial?: 'water-block' | 'server'
  /** Case: shorter card limits that depend on something else ("305mm / 230mm With ATX PSU"). */
  gpuLengthConditions?: { mm: number; when: string }[]
  /** Storage: a hard disk, not an SSD. */
  hardDisk?: boolean
}

const clean = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim()

export function parseSocket(value: string | null | undefined): string | undefined {
  const text = clean(value).toUpperCase().replace(/SOCKET/g, '').replace(/[\s-]/g, '')
  if (!text) return undefined
  return /^\d{3,4}X?$/.test(text) ? `LGA${text}` : text
}

export function parseMemoryType(value: string | null | undefined): string | undefined {
  const match = clean(value).toUpperCase().match(/DDR\s*([2-6])/)
  return match ? `DDR${match[1]}` : undefined
}

/** Every motherboard size named in a text ("Micro-ATX Mini-ITX", "ATX / mATX"). */
export function parseBoardSizes(value: string | null | undefined): BoardSize[] {
  const text = ` ${clean(value).toUpperCase()} `
    .replace(/E[\s-]?ATX|EXTENDED[\s-]*ATX/g, ' EATX ')
    .replace(/MICRO[\s-]*ATX|M[\s-]ATX|\bMATX\b|UATX|µATX/g, ' MATX ')
    .replace(/MINI[\s-]*ITX|\bITX\b/g, ' ITX ')
  const found = new Set<BoardSize>()
  for (const size of BOARD_SIZES) if (new RegExp(`\\b${size}\\b`).test(text)) found.add(size)
  return BOARD_SIZES.filter((size) => found.has(size))
}

const largest = (sizes: BoardSize[]) => (sizes.length ? sizes[sizes.length - 1] : undefined)
export const boardRank = (size: BoardSize) => BOARD_SIZES.indexOf(size)

/** The largest length in a text, in mm ("285 x 120 x 50 mm", "41 cm"), within a sane range. */
export function parseLengthMm(value: string | null | undefined): number | undefined {
  const text = clean(value).toLowerCase().replace(/,/g, '')
  // A wattage typed into a size field ("450 Watt") is not a length.
  if (/\d\s*(w|watt|watts)\b/.test(text) && !/\d\s*(mm|cm)\b/.test(text)) return undefined
  const numbers = [...text.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]))
  const inRange = (factor: number) => numbers.map((n) => n * factor).filter((n) => n >= 100 && n <= 600)
  // "41 cm" is 410 mm; "276 x 120 x 27 cm" is a typo for mm, as cm would be 2.7 m.
  const lengths = /\bcm\b/.test(text) && !/\bmm\b/.test(text) && inRange(10).length ? inRange(10) : inRange(1)
  return lengths.length ? Math.max(...lengths) : undefined
}

/** A wattage ("550 Watt", "750W", "220W"): the first number from 50 to 3000. */
export function parseWatts(value: string | null | undefined): number | undefined {
  const numbers = [...clean(value).replace(/,/g, '').matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]))
  return numbers.find((n) => n >= 50 && n <= 3000)
}

const SOCKET = /LGA[\s-]*\d{2}[\dX]{1,2}(?:-3(?!\d))?|(?:SWRX|STRX|STR|TRX|TR|AM|FM|SP)\d\+?|(?<![\dA-Z])\d{3}[\dX](?![\dA-Z])/g

/**
 * Every socket a cooler lists, however they are separated: one per line, by , / ; or spaces, or run
 * together ("Intel® LGA-1700\nAMD AM5", "LGA1150/1151", "LGA1851LGA1700AM5").
 */
export function parseSocketList(value: string | null | undefined): string[] {
  const found = clean(value).toUpperCase().match(SOCKET) ?? []
  return [...new Set(found.map(parseSocket).filter((socket): socket is string => Boolean(socket)))]
}

/**
 * Whether a cooler socket entry covers a CPU socket; an "X" in the entry matches any digit (LGA115X).
 * An LGA1700 cooler also fits LGA1851: Intel kept the mounting holes in the same places.
 */
export function socketCovers(entry: string, socket: string): boolean {
  if (entry === socket || (entry === 'LGA1700' && socket === 'LGA1851')) return true
  if (!entry.includes('X')) return false
  const pattern = '^' + entry.replace(/X/g, '\\d') + '$'
  return new RegExp(pattern).test(socket)
}

/** Sticks in a RAM pack ("32GB (16GBx2)" -> 2, "16GB (2x 8GB)" -> 2). */
export function parseRamSticks(value: string | null | undefined): number | undefined {
  const text = clean(value).replace(/[×*]/g, 'x')
  const match = text.match(/GB\s*x\s*(\d+)|(\d+)\s*x\s*\d+\s*GB/i)
  if (match) return Number(match[1] ?? match[2])
  // "32GB (16x2)" / "(2x16)": no unit inside, so the stick count is the smaller number.
  const bare = text.match(/\(\s*(\d+)\s*x\s*(\d+)\s*\)/i)
  return bare ? Math.min(Number(bare[1]), Number(bare[2])) : undefined
}

/** The first capacity in a text, GB ("128GB (64GBx2)" -> 128, "64 GB" -> 64). */
export function parseGb(value: string | null | undefined): number | undefined {
  const match = clean(value).match(/(\d+)\s*(GB|TB)/i)
  return match ? Number(match[1]) * (/tb/i.test(match[2]) ? 1024 : 1) : undefined
}

/** A board's shorter side, mm, however it is written ("277 x 304.8 mm", "30.5 cm x 28.5 cm"). */
export function parseBoardDepthMm(value: string | null | undefined): number | undefined {
  const sides = [...clean(value).matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0])).slice(0, 2)
  if (sides.length < 2) return undefined
  const mm = Math.min(...sides) * (/\bcm\b/i.test(clean(value)) ? 10 : 1)
  return mm >= 150 && mm <= 400 ? mm : undefined
}

/** The E-ATX width limit a case states ("E-ATX Up to 277mm width", "E-ATX Up to 280 x 305mm" -> 280). */
export function parseMaxBoardDepthMm(value: string | null | undefined): number | undefined {
  const match = clean(value).match(/E-?ATX\s*(?:up to\s*)?(\d{3})(?:\s*(?:mm)?\s*x\s*(\d{3}))?\s*mm/i)
  return match ? Math.min(Number(match[1]), Number(match[2] ?? match[1])) : undefined
}

/** Radiator positions of a case and the largest size each takes. */
export function parseRadiatorSpots(value: string | null | undefined): { where: string; maxMm: number }[] {
  return [...clean(value).matchAll(/([A-Za-z]+)\s*:\s*([\d,\s]+)mm/g)].flatMap((m) => {
    const maxMm = parseMaxRadiatorMm(m[2])
    return maxMm ? [{ where: m[1].toLowerCase(), maxMm }] : []
  })
}

/** Card limits that hold only in some setup ("305mm / 230mm With ATX PSU" -> 230, "With ATX PSU"). */
export function parseLengthConditions(value: string | null | undefined): { mm: number; when: string }[] {
  return [...clean(value).matchAll(/(\d+(?:\.\d+)?)\s*mm\s+(with\b[^/]*)/gi)].map((m) => ({ mm: Number(m[1]), when: m[2].trim() }))
}

/** "3 x 6+2-pin / 1 x 12V-2x6" -> [3, "6+2-pin"], [1, "12V-2x6"]. The "2x6" of a plug's name isn't a count. */
function plugList(value: string | null | undefined): { count: number; plug: string }[] {
  return [...clean(value).matchAll(/(?:^|[\s/])(\d+)\s+x\s+(.*?)(?=(?:[\s/]+\d+\s+x\s)|$)/gi)].map((m) => ({ count: Number(m[1]), plug: m[2].trim() }))
}
const is16Pin = (plug: string) => /16[\s-]*pin|12\s*\+\s*4|12V-?2x6|12VHPWR/i.test(plug)
const is8Pin = (plug: string) => /(^|\D)8[\s-]*pin|6\s*\+\s*2|6[\s-]*pin/i.test(plug)

/** Graphics-card plugs of a PSU. A cable "to" 8-pin plugs hangs off a 16-pin socket and counts as 8-pin ones. */
export function parsePsuPlugs(value: string | null | undefined): { pin16: number; pin8: number } | undefined {
  const plugs = { pin16: 0, pin8: 0 }
  for (const { count, plug } of plugList(value)) {
    if (/\bto\b/i.test(plug)) plugs.pin8 += count * (/dual|2\s*x/i.test(plug.split(/\bto\b/i)[1]) ? 2 : 1)
    else if (is16Pin(plug)) plugs.pin16 += count
    else if (is8Pin(plug)) plugs.pin8 += count
  }
  return plugs.pin16 || plugs.pin8 ? plugs : undefined
}

/**
 * Power plugs a graphics card needs. GeForce RTX 5070 and up always have one 16-pin socket, even where
 * the sheet lists the 8-pin plugs of the adapter in the box. undefined = the sheet doesn't say.
 */
export function parseGpuPlugs(name: string, value: string | null | undefined): PartFacts['gpuPlugs'] {
  const chip = name.toUpperCase().match(/RTX\s*50([789])0/)?.[1]
  const list = plugList(value)
  const sixteen = list.find(({ plug }) => is16Pin(plug))
  if (chip || sixteen) {
    const stated = clean(value).match(/to\s+(\d)\s*x\s*8/i)?.[1] ?? (sixteen ? undefined : list.find(({ plug }) => is8Pin(plug))?.count)
    const usual = chip === '9' ? 4 : chip === '8' ? 3 : 2
    return { pin16: 1, pin8: 0, adapter8: Math.max(Number(stated ?? 0), usual) }
  }
  const pin8 = list.filter(({ plug }) => is8Pin(plug)).reduce((sum, { count }) => sum + count, 0)
  return pin8 ? { pin16: 0, pin8, adapter8: 0 } : undefined
}

/** Whether a CPU has graphics of its own, from its sheet and its model suffix; undefined when neither says. */
export function parseHasIgpu(name: string, graphics: string | null | undefined): boolean | undefined {
  if (/\d{3,5}K?F\b/i.test(name) || /discrete|required/i.test(clean(graphics))) return false
  return /[a-z]/i.test(clean(graphics)) && !/^n\/?a$/i.test(clean(graphics)) ? true : undefined
}

const RADIATOR_SIZES = [120, 140, 240, 280, 360, 420, 480]

// A radiator is longer than the fans it carries: 240 ones run 270-290 mm, 280 ones 310 and up.
const RADIATOR_ENDS_MM = 20

/** Radiator size class from its length ("276 x 120 x 27 mm" -> 240), else its fans ("2 x 120mm" -> 240), else the name ("NAUTILUS 360 RS"). */
export function parseRadiatorMm(dimensions: string | null | undefined, fans?: string | null, name?: string): number | undefined {
  const length = parseLengthMm(dimensions)
  if (length !== undefined) {
    const fits = RADIATOR_SIZES.filter((size) => size === length || size + RADIATOR_ENDS_MM <= length)
    if (fits.length) return fits[fits.length - 1]
  }
  const match = clean(fans).toLowerCase().match(/(\d+)\s*x\s*(120|140)\s*mm/)
  if (match) return Number(match[1]) * Number(match[2])
  const named = clean(name).match(/(?<![\w-])(120|140|240|280|360|420)(?![\w-])/)
  return named ? Number(named[1]) : undefined
}

/** The largest radiator size a case lists ("Front : 120,240,360mm Top : 240mm" -> 360). */
export function parseMaxRadiatorMm(value: string | null | undefined): number | undefined {
  const sizes = [...clean(value).matchAll(/\d+/g)].map((m) => Number(m[0])).filter((n) => RADIATOR_SIZES.includes(n))
  return sizes.length ? Math.max(...sizes) : undefined
}

const select = {
  id: true,
  name: true,
  category: true,
  cpu: { select: { socket: true, tdpWatts: true, maxTdpWatts: true, graphics: true } },
  specValues: { select: { value: true, field: { select: { key: true } } } },
} satisfies Prisma.ProductSelect

type Row = Prisma.ProductGetPayload<{ select: typeof select }>

// Boards with their plugs on the back, and the cases made for them: MSI "PZ" (Project Zero), ASUS "BTF", GIGABYTE "STEALTH".
const BACK_CONNECT = /\bPZ\b|PROJECT ZERO|\bBTF\b|\bSTEALTH\b|BACK[\s-]?CONNECT/i

function toFacts(row: Row): PartFacts | undefined {
  const slot = slotOf(row.category)
  if (!slot) return undefined
  const spec = Object.fromEntries(row.specValues.map((v) => [v.field.key, v.value]))
  const facts: PartFacts = { id: row.id, name: clean(row.name), category: slot }
  switch (row.category) {
    case 'cpu':
      facts.socket = parseSocket(row.cpu?.socket)
      facts.cpuTdpW = row.cpu?.tdpWatts || undefined
      // AMD's package power limit is 1.35 x TDP on AM4 and AM5; Intel's maximum has to be on file.
      facts.cpuPeakW = row.cpu?.maxTdpWatts || (facts.cpuTdpW && /^AM[45]$/.test(facts.socket ?? '') ? Math.round(facts.cpuTdpW * 1.35) : undefined)
      facts.hasIgpu = parseHasIgpu(facts.name, row.cpu?.graphics)
      break
    case 'motherboard':
      facts.socket = parseSocket(spec.socket)
      facts.memoryType = parseMemoryType(spec.memoryType)
      facts.ramSlots = Number(clean(spec.memorySlots).match(/^\d+/)?.[0]) || undefined
      facts.boardSize = largest(parseBoardSizes(spec.formFactor))
      facts.boardDepthMm = parseBoardDepthMm(spec.dimensions)
      facts.maxMemoryGb = parseGb(spec.maxMemory)
      facts.backConnect = BACK_CONNECT.test(facts.name) || undefined
      break
    case 'ram':
      facts.notebookRam = /notebook|so-?dimm|โน้ตบุ๊[คก]/i.test(row.name) || undefined
      facts.ramSticks = parseRamSticks(spec.capacity) ?? parseRamSticks(facts.name)
      facts.ramGb = parseGb(spec.capacity) ?? parseGb(facts.name)
      facts.memoryType = parseMemoryType(spec.memoryType)
      break
    case 'gpu':
      facts.gpuLengthMm = parseLengthMm(spec.dimension)
      facts.recommendedPsuW = parseWatts(spec.powerRequirement)
      facts.gpuPlugs = parseGpuPlugs(facts.name, spec.powerConnector)
      // AORUS WATERFORCE cards come with a 360 mm radiator; "WB" ones are a bare water block.
      if (/FROSTBITE|WATERFORCE.*\bWB\b|\bWATER\s*BLOCK\b/i.test(facts.name)) facts.gpuSpecial = 'water-block'
      else if (/SERVER EDITION/i.test(facts.name)) facts.gpuSpecial = 'server'
      else if (/WATERFORCE/i.test(facts.name)) facts.gpuRadiatorMm = 360
      break
    case 'psu':
      facts.psuW = parseWatts(spec.continuousPower)
      facts.psuPlugs = parsePsuPlugs(spec.pcieConnector)
      facts.psuSize = /SFX/i.test(`${spec.formFactor ?? ''} ${facts.name}`) ? 'SFX' : 'ATX'
      break
    case 'case':
      facts.maxBoardSize = largest(parseBoardSizes(spec.mainboardSupport))
      facts.maxGpuLengthMm = parseLengthMm(spec.vgaSupport)
      facts.maxCoolerHeightMm = parseLengthMm(spec.cpuCoolerSupport)
      facts.maxRadiatorMm = parseMaxRadiatorMm(spec.radiatorSupport)
      facts.radiatorSpots = parseRadiatorSpots(spec.radiatorSupport)
      facts.maxBoardDepthMm = parseMaxBoardDepthMm(spec.mainboardSupport)
      facts.gpuLengthConditions = parseLengthConditions(spec.vgaSupport)
      facts.backConnectReady = BACK_CONNECT.test(`${facts.name} ${spec.mainboardSupport ?? ''}`) || undefined
      break
    case 'storage':
      facts.hardDisk = /\bHDD\b|ฮาร์ดดิสก์/i.test(facts.name) || undefined
      break
    case 'air_cooler':
      facts.coolerKind = 'air'
      facts.coolerSockets = parseSocketList(spec.cpuSocket)
      facts.coolerHeightMm = parseLengthMm(spec.dimensions)
      facts.coolerTdpW = parseWatts(spec.tdp)
      break
    case 'liquid_cooler':
      facts.coolerKind = 'liquid'
      facts.coolerSockets = parseSocketList(spec.cpuSocket)
      facts.radiatorMm = parseRadiatorMm(spec.radiatorDimensions, spec.fanQuantity, facts.name)
      break
  }
  return facts
}

export async function loadPartFacts(where: Prisma.ProductWhereInput): Promise<PartFacts[]> {
  const rows = await prisma.product.findMany({ where, select })
  return rows.map(toFacts).filter((facts): facts is PartFacts => Boolean(facts))
}
