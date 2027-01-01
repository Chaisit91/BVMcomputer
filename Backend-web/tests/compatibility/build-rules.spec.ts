import { test, expect } from '@playwright/test'
import {
  parseBoardDepthMm, parseGpuPlugs, parseHasIgpu, parseLengthConditions, parseMaxBoardDepthMm, parsePsuPlugs,
  parseRadiatorMm, parseRadiatorSpots, parseRamSticks, socketCovers, type PartFacts,
} from '../../src/modules/compatibility/partFacts'
import { checkBuild } from '../../src/modules/compatibility/rules'
import { planRuleUpgrade, type PoolPart } from '../../src/modules/compatibility/ruleUpgrade'

// The rules about a whole build, and the upgrade advice used when the AI can't answer. No database.

const part = (category: PartFacts['category'], facts: Partial<PartFacts> = {}): PartFacts => ({
  id: `${category}-1`, name: `test ${category}`, category, ...facts,
})
const verdict = (build: Parameters<typeof checkBuild>[0], code: string) => checkBuild(build).find((c) => c.code === code)?.status

test.describe('reading spec text', () => {
  test('TC-COMPAT-20: board and case widths, radiators, sticks', () => {
    expect(parseBoardDepthMm('277 x 304.8 mm')).toBe(277)
    expect(parseBoardDepthMm('30.5 cm x 28.5 cm')).toBe(285)
    expect(parseMaxBoardDepthMm('E-ATX Up to 277mm width / ATX')).toBe(277)
    expect(parseMaxBoardDepthMm('E-ATX Up to 280 x 305mm / ATX')).toBe(280)
    expect(parseMaxBoardDepthMm('E-ATX / ATX')).toBeUndefined()
    expect(parseRadiatorMm('', '', 'CORSAIR NAUTILUS 360 RS LCD')).toBe(360)
    expect(parseRadiatorSpots('Front : 240,360mm / Top : 240mm')).toEqual([{ where: 'front', maxMm: 360 }, { where: 'top', maxMm: 240 }])
    expect(parseLengthConditions('305mm / 230mm With ATX PSU')).toEqual([{ mm: 230, when: 'With ATX PSU' }])
    expect(parseRamSticks('32GB (16x2)')).toBe(2)
  })

  test('TC-COMPAT-21: power plugs of cards and PSUs', () => {
    expect(parseGpuPlugs('RTX 5060', '1 x 8-pin')).toEqual({ pin16: 0, pin8: 1, adapter8: 0 })
    expect(parseGpuPlugs('RTX 5080', '3 x 8-pin')).toEqual({ pin16: 1, pin8: 0, adapter8: 3 })
    expect(parseGpuPlugs('RTX 3050', 'N/A')).toBeUndefined()
    expect(parsePsuPlugs('4 x 6+2-pin / 1 x 12V-2x6 (12+4) Pin')).toEqual({ pin16: 1, pin8: 4 })
    expect(parsePsuPlugs('1 x 12V-2x6 (12+4) Pin / 2 x 12V-2x6 to Dual 8-Pin (6+2) / 2 x 6+2-pin')).toEqual({ pin16: 1, pin8: 6 })
  })

  test('TC-COMPAT-22: CPUs without graphics; LGA1700 coolers on LGA1851', () => {
    expect(parseHasIgpu('CORE I5-14400F 2.5GHz', '')).toBe(false)
    expect(parseHasIgpu('RYZEN 5 5600', 'Discrete Graphics Card Required')).toBe(false)
    expect(parseHasIgpu('CORE I5-14400', 'Intel UHD 730')).toBe(true)
    expect(parseHasIgpu('RYZEN 7', '-')).toBeUndefined()
    expect(socketCovers('LGA1700', 'LGA1851')).toBe(true)
    expect(socketCovers('LGA1851', 'LGA1700')).toBe(false)
  })
})

test.describe('build rules', () => {
  test('TC-COMPAT-23: a CPU without graphics warns until there is a card', () => {
    const cpu = part('cpu', { hasIgpu: false })
    expect(verdict({ cpu }, 'no_display')).toBe('unknown')
    expect(verdict({ cpu, gpu: part('gpu') }, 'no_display')).toBeUndefined()
  })

  test('TC-COMPAT-24: notebook RAM never fits, even before a board is picked', () => {
    expect(verdict({ ram: part('ram', { notebookRam: true }) }, 'memory_form')).toBe('fail')
  })

  test('TC-COMPAT-25: more RAM than the board takes', () => {
    const ram = part('ram', { ramGb: 128 })
    expect(verdict({ motherboard: part('motherboard', { maxMemoryGb: 96 }), ram }, 'memory_capacity')).toBe('fail')
    expect(verdict({ motherboard: part('motherboard', { maxMemoryGb: 128 }), ram }, 'memory_capacity')).toBeUndefined()
  })

  test('TC-COMPAT-26: E-ATX boards by their real width', () => {
    const motherboard = part('motherboard', { boardSize: 'EATX', boardDepthMm: 285 })
    expect(verdict({ motherboard, case: part('case', { maxBoardSize: 'EATX', maxBoardDepthMm: 277 }) }, 'board_size')).toBe('fail')
    expect(verdict({ motherboard, case: part('case', { maxBoardSize: 'EATX', maxBoardDepthMm: 310 }) }, 'board_size')).toBe('pass')
    expect(verdict({ motherboard, case: part('case', { maxBoardSize: 'EATX' }) }, 'board_size')).toBe('unknown')
  })

  test('TC-COMPAT-27: graphics card plugs', () => {
    const gpu = part('gpu', { gpuPlugs: { pin16: 1, pin8: 0, adapter8: 3 } })
    expect(verdict({ gpu, psu: part('psu', { psuPlugs: { pin16: 1, pin8: 1 } }) }, 'gpu_plugs')).toBe('pass')
    expect(verdict({ gpu, psu: part('psu', { psuPlugs: { pin16: 0, pin8: 4 } }) }, 'gpu_plugs')).toBe('pass')
    expect(verdict({ gpu, psu: part('psu', { psuPlugs: { pin16: 0, pin8: 2 } }) }, 'gpu_plugs')).toBe('unknown')
  })

  test('TC-COMPAT-28: card length that depends on the PSU or a front radiator', () => {
    const gpu = part('gpu', { gpuLengthMm: 300 })
    const small = part('case', { maxGpuLengthMm: 305, gpuLengthConditions: [{ mm: 230, when: 'With ATX PSU' }] })
    expect(verdict({ gpu, case: small, psu: part('psu', { psuSize: 'ATX' }) }, 'gpu_length_condition')).toBe('fail')
    expect(verdict({ gpu, case: small, psu: part('psu', { psuSize: 'SFX' }) }, 'gpu_length_condition')).toBe('pass')
    const front = part('case', { maxGpuLengthMm: 340, radiatorSpots: [{ where: 'front', maxMm: 360 }, { where: 'top', maxMm: 240 }] })
    expect(verdict({ gpu, case: front, cooling: part('cooling', { radiatorMm: 360 }) }, 'front_radiator_gpu')).toBe('unknown')
    expect(verdict({ gpu, case: front, cooling: part('cooling', { radiatorMm: 240 }) }, 'front_radiator_gpu')).toBeUndefined()
  })

  test('TC-COMPAT-29: a cooler that covers the TDP but not the peak power', () => {
    const cpu = part('cpu', { cpuTdpW: 125, cpuPeakW: 253 })
    expect(verdict({ cpu, cooling: part('cooling', { coolerKind: 'air', coolerTdpW: 220 }) }, 'cooler_tdp')).toBe('unknown')
    expect(verdict({ cpu, cooling: part('cooling', { coolerKind: 'air', coolerTdpW: 260 }) }, 'cooler_tdp')).toBe('pass')
    expect(verdict({ cpu, cooling: part('cooling', { coolerKind: 'liquid', radiatorMm: 240 }) }, 'cooler_tdp')).toBe('unknown')
    expect(verdict({ cpu, cooling: part('cooling', { coolerKind: 'liquid', radiatorMm: 360 }) }, 'cooler_tdp')).toBeUndefined()
  })
})

test.describe('upgrade advice without the AI', () => {
  const item = (id: string, category: PartFacts['category'], name: string, price: number, facts: Partial<PartFacts> = {}): PoolPart =>
    ({ price, facts: { ...part(category, facts), id, name } })
  const build = {
    cpu: part('cpu', { name: 'RYZEN 5 5500', socket: 'AM4' }),
    motherboard: part('motherboard', { socket: 'AM4', memoryType: 'DDR4' }),
    ram: part('ram', { memoryType: 'DDR4', ramGb: 16 }),
    gpu: part('gpu', { name: 'RTX 3050 6GB', recommendedPsuW: 450 }),
    psu: part('psu', { psuW: 550 }),
  }
  const pool = {
    gpu: [
      item('dear-weak', 'gpu', 'RTX 5050 8GB LIMITED', 19000, { recommendedPsuW: 550 }),
      item('strong', 'gpu', 'RTX 5060 8GB', 17000, { recommendedPsuW: 550 }),
      item('hungry', 'gpu', 'RTX 5070 12GB', 30000, { recommendedPsuW: 650 }),
    ],
    psu: [item('psu650', 'psu', 'PSU 650W', 1700, { psuW: 650 }), item('psu850', 'psu', 'PSU 850W', 3500, { psuW: 850 })],
    cpu: [item('x3d', 'cpu', 'RYZEN 7 7800X3D', 12000, { socket: 'AM5' })],
    motherboard: [item('b650', 'motherboard', 'B650', 4000, { socket: 'AM5', memoryType: 'DDR5' })],
    ram: [item('ddr5', 'ram', 'DDR5 16GB', 7000, { memoryType: 'DDR5', ramGb: 16 })],
  }
  const plan = (budget: number | null, more: Partial<Parameters<typeof planRuleUpgrade>[0]> = {}) =>
    planRuleUpgrade({ build, pool, budget, usage: 'เล่นเกม (Gaming)', chosen: {}, unknownParts: [], ...more })
  const ids = (picks: ReturnType<typeof plan>, tier: string) => picks.filter((p) => p.tier === tier).map((p) => p.part.facts.id)

  test('TC-UPRULE-01: the stronger card, not the dearer one', () => {
    expect(ids(plan(20000), 'primary')).toEqual(['strong'])
  })

  test('TC-UPRULE-02: a card that needs more power brings its PSU, both inside the budget', () => {
    expect(ids(plan(32000), 'primary')).toEqual(['hungry', 'psu650'])
    expect(ids(plan(31000), 'primary')).toEqual(['strong'])
  })

  test('TC-UPRULE-03: a CPU on a new socket brings the board and RAM', () => {
    expect(ids(plan(25000, { usage: 'ตัดต่อ/กราฟิก (Creator)' }), 'primary')).toEqual(['x3d', 'b650', 'ddr5'])
  })

  test('TC-UPRULE-04: nothing worth buying gives nothing, and unknown parts are left alone', () => {
    expect(ids(plan(3000), 'primary')).toEqual([])
    expect(plan(20000, { unknownParts: ['gpu'] }).some((p) => p.slot === 'gpu')).toBe(false)
  })
})
