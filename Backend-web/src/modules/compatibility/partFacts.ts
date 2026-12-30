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

/** Whether a cooler socket entry covers a CPU socket; an "X" in the entry matches any digit (LGA115X). */
export function socketCovers(entry: string, socket: string): boolean {
  if (entry === socket) return true
  if (!entry.includes('X')) return false
  const pattern = '^' + entry.replace(/X/g, '\\d') + '$'
  return new RegExp(pattern).test(socket)
}

/** Sticks in a RAM pack ("32GB (16GBx2)" -> 2, "16GB (2x 8GB)" -> 2). */
export function parseRamSticks(value: string | null | undefined): number | undefined {
  const match = clean(value).match(/GB\s*x\s*(\d+)|(\d+)\s*x\s*\d+\s*GB/i)
  return match ? Number(match[1] ?? match[2]) : undefined
}

const RADIATOR_SIZES = [120, 140, 240, 280, 360, 420, 480]

// A radiator is longer than the fans it carries: 240 ones run 270-290 mm, 280 ones 310 and up.
const RADIATOR_ENDS_MM = 20

/** Radiator size class from its length ("276 x 120 x 27 mm" -> 240), else from its fans ("2 x 120mm" -> 240). */
export function parseRadiatorMm(dimensions: string | null | undefined, fans?: string | null): number | undefined {
  const length = parseLengthMm(dimensions)
  if (length !== undefined) {
    const fits = RADIATOR_SIZES.filter((size) => size === length || size + RADIATOR_ENDS_MM <= length)
    if (fits.length) return fits[fits.length - 1]
  }
  const match = clean(fans).toLowerCase().match(/(\d+)\s*x\s*(120|140)\s*mm/)
  return match ? Number(match[1]) * Number(match[2]) : undefined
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
  cpu: { select: { socket: true, tdpWatts: true } },
  specValues: { select: { value: true, field: { select: { key: true } } } },
} satisfies Prisma.ProductSelect

type Row = Prisma.ProductGetPayload<{ select: typeof select }>

function toFacts(row: Row): PartFacts | undefined {
  const slot = slotOf(row.category)
  if (!slot) return undefined
  const spec = Object.fromEntries(row.specValues.map((v) => [v.field.key, v.value]))
  const facts: PartFacts = { id: row.id, name: clean(row.name), category: slot }
  switch (row.category) {
    case 'cpu':
      facts.socket = parseSocket(row.cpu?.socket)
      facts.cpuTdpW = row.cpu?.tdpWatts || undefined
      break
    case 'motherboard':
      facts.socket = parseSocket(spec.socket)
      facts.memoryType = parseMemoryType(spec.memoryType)
      facts.ramSlots = Number(clean(spec.memorySlots).match(/^\d+/)?.[0]) || undefined
      facts.boardSize = largest(parseBoardSizes(spec.formFactor))
      break
    case 'ram':
      facts.notebookRam = /notebook|so-?dimm|โน้ตบุ๊[คก]/i.test(row.name) || undefined
      facts.ramSticks = parseRamSticks(spec.capacity)
      facts.memoryType = parseMemoryType(spec.memoryType)
      break
    case 'gpu':
      facts.gpuLengthMm = parseLengthMm(spec.dimension)
      facts.recommendedPsuW = parseWatts(spec.powerRequirement)
      break
    case 'psu':
      facts.psuW = parseWatts(spec.continuousPower)
      break
    case 'case':
      facts.maxBoardSize = largest(parseBoardSizes(spec.mainboardSupport))
      facts.maxGpuLengthMm = parseLengthMm(spec.vgaSupport)
      facts.maxCoolerHeightMm = parseLengthMm(spec.cpuCoolerSupport)
      facts.maxRadiatorMm = parseMaxRadiatorMm(spec.radiatorSupport)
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
      facts.radiatorMm = parseRadiatorMm(spec.radiatorDimensions, spec.fanQuantity)
      break
  }
  return facts
}

export async function loadPartFacts(where: Prisma.ProductWhereInput): Promise<PartFacts[]> {
  const rows = await prisma.product.findMany({ where, select })
  return rows.map(toFacts).filter((facts): facts is PartFacts => Boolean(facts))
}
