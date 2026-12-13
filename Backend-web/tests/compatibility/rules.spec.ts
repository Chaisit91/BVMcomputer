import { test, expect } from '@playwright/test'
import {
  parseBoardSizes, parseLengthMm, parseMaxRadiatorMm, parseMemoryType, parseRadiatorMm, parseSocket, parseSocketList,
  parseWatts, socketCovers, type PartFacts,
} from '../../src/modules/compatibility/partFacts'
import { checkBuild, overallStatus } from '../../src/modules/compatibility/rules'

// The PC builder's compatibility rules (src/modules/compatibility) — pure
// functions, no database. Values below are written the way admins enter them
// in the spec sheet.

const part = (category: PartFacts['category'], facts: Partial<PartFacts> = {}): PartFacts => ({
  id: `${category}-1`, name: `test ${category}`, category, ...facts,
})

test.describe('reading spec text', () => {
  test('TC-COMPAT-01: socket spelling differences read the same', () => {
    expect(parseSocket('LGA 1700')).toBe('LGA1700')
    expect(parseSocket('\tLGA 1851')).toBe('LGA1851')
    expect(parseSocket('lga1700')).toBe('LGA1700')
    expect(parseSocket('1700')).toBe('LGA1700')
    expect(parseSocket('AM5')).toBe('AM5')
    expect(parseSocket('')).toBeUndefined()
  })

  test('TC-COMPAT-02: memory type, board sizes, lengths, watts', () => {
    expect(parseMemoryType('DDR5')).toBe('DDR5')
    expect(parseMemoryType('2 x DDR4 DIMM')).toBe('DDR4')
    expect(parseMemoryType('-')).toBeUndefined()
    expect(parseBoardSizes('Micro-ATX Mini-ITX')).toEqual(['ITX', 'MATX'])
    expect(parseBoardSizes('E-ATX / ATX / mATX')).toEqual(['MATX', 'ATX', 'EATX'])
    expect(parseBoardSizes('Mini-Tower')).toEqual([])
    expect(parseLengthMm('262.1 x 126.3 x 40.1 mm')).toBe(262.1)
    expect(parseLengthMm('410mm')).toBe(410)
    expect(parseLengthMm('41 cm')).toBe(410)
    expect(parseLengthMm('450 Watt')).toBeUndefined()
    expect(parseLengthMm('-')).toBeUndefined()
    expect(parseWatts('550 Watt')).toBe(550)
    expect(parseWatts('1,000W')).toBe(1000)
    expect(parseWatts('N/A')).toBeUndefined()
  })
})

test.describe('rules', () => {
  test('TC-COMPAT-03: CPU and motherboard socket', () => {
    const pass = checkBuild({ cpu: part('cpu', { socket: 'AM4' }), motherboard: part('motherboard', { socket: 'AM4' }) })
    expect(pass.map((c) => [c.code, c.status])).toEqual([['cpu_socket', 'pass']])
    const [fail] = checkBuild({ cpu: part('cpu', { socket: 'AM4' }), motherboard: part('motherboard', { socket: 'AM5' }) })
    expect(fail).toMatchObject({ status: 'fail', replace: 'motherboard', detail: 'CPU ใช้ Socket AM4 แต่เมนบอร์ดเป็น AM5' })
  })

  test('TC-COMPAT-04: RAM generation must match the board', () => {
    const [check] = checkBuild({ motherboard: part('motherboard', { memoryType: 'DDR5' }), ram: part('ram', { memoryType: 'DDR4' }) })
    expect(check).toMatchObject({ code: 'memory_type', status: 'fail', replace: 'ram' })
  })

  test('TC-COMPAT-05: a case takes boards up to its largest size', () => {
    const fits = checkBuild({ motherboard: part('motherboard', { boardSize: 'ITX' }), case: part('case', { maxBoardSize: 'MATX' }) })
    expect(fits[0].status).toBe('pass')
    const tooBig = checkBuild({ motherboard: part('motherboard', { boardSize: 'ATX' }), case: part('case', { maxBoardSize: 'MATX' }) })
    expect(tooBig[0]).toMatchObject({ code: 'board_size', status: 'fail', replace: 'case' })
  })

  test('TC-COMPAT-06: graphics card length vs case, PSU wattage vs card', () => {
    const build = {
      gpu: part('gpu', { gpuLengthMm: 336, recommendedPsuW: 750 }),
      case: part('case', { maxGpuLengthMm: 320 }),
      psu: part('psu', { psuW: 650 }),
    }
    const byCode = Object.fromEntries(checkBuild(build).map((c) => [c.code, c]))
    expect(byCode.gpu_length).toMatchObject({ status: 'fail', replace: 'case' })
    expect(byCode.psu_wattage).toMatchObject({ status: 'fail', replace: 'psu', fix: 'เลือก PSU 750W ขึ้นไป' })
    const ok = checkBuild({ ...build, case: part('case', { maxGpuLengthMm: 410 }), psu: part('psu', { psuW: 750 }) })
    expect(ok.every((c) => c.status === 'pass')).toBe(true)
  })

  test('TC-COMPAT-07: missing data ("", "-", "N/A") skips the rule as a pass', () => {
    const [check] = checkBuild({ cpu: part('cpu', { socket: 'AM5' }), motherboard: part('motherboard', { socket: parseSocket('-') }) })
    expect(check.status).toBe('pass')
    expect(check.detail).toContain('ไม่มีข้อมูล Socket')
    expect(check.detail).toContain('test motherboard')
    expect(overallStatus([check])).toBe('pass')
    const [power] = checkBuild({ gpu: part('gpu', { recommendedPsuW: parseWatts('N/A') }), psu: part('psu', { psuW: 550 }) })
    expect(power.status).toBe('pass')
    const [length] = checkBuild({ gpu: part('gpu', { gpuLengthMm: parseLengthMm('-') }), case: part('case', { maxGpuLengthMm: 400 }) })
    expect(length.status).toBe('pass')
    // Real data that doesn't fit still fails.
    const [clash] = checkBuild({ cpu: part('cpu', { socket: 'AM5' }), motherboard: part('motherboard', { socket: 'AM4' }) })
    expect(clash.status).toBe('fail')
  })

  test('TC-COMPAT-08: parts with no rule between them give no checks', () => {
    expect(checkBuild({ cpu: part('cpu', { socket: 'AM5' }), storage: part('storage'), gpu: part('gpu') })).toEqual([])
    expect(overallStatus([])).toBeNull()
  })
})

test.describe('CPU coolers (ซิงค์ลม / ชุดน้ำ)', () => {
  test('TC-COMPAT-09: reading cooler specs', () => {
    expect(parseSocketList('Intel® LGA-1851\nIntel® LGA-1700\nIntel® LGA-115X\nAMD AM5\nAMD AM4')).toEqual(['LGA1851', 'LGA1700', 'LGA115X', 'AM5', 'AM4'])
    expect(parseSocketList('LGA1150/1151/1155')).toEqual(['LGA1150', 'LGA1151', 'LGA1155'])
    expect(socketCovers('LGA115X', 'LGA1151')).toBe(true)
    expect(socketCovers('LGA115X', 'LGA1700')).toBe(false)
    expect(parseLengthMm('95.5 x 125 x 156.7 mm')).toBe(156.7)
    // Radiator size class: "cm" here is a typo for mm.
    expect(parseRadiatorMm('276 x 120 x 27 cm')).toBe(240)
    expect(parseRadiatorMm('397 x 120 x 27 mm')).toBe(360)
    expect(parseRadiatorMm('', '2 x 120mm')).toBe(240)
    expect(parseMaxRadiatorMm('Front : 120,240,360mm Top : 120,240mm Rear : 120mm')).toBe(360)
    expect(parseWatts('220W')).toBe(220)
  })

  test('TC-COMPAT-10: cooler socket must cover the CPU socket', () => {
    const cooler = part('cooling', { coolerKind: 'air', coolerSockets: ['LGA1851', 'LGA1700', 'AM5', 'AM4'] })
    expect(checkBuild({ cpu: part('cpu', { socket: 'AM5' }), cooling: cooler })[0]).toMatchObject({ code: 'cooler_socket', status: 'pass' })
    const old = part('cooling', { coolerKind: 'liquid', coolerSockets: ['LGA115X', 'LGA1200'] })
    expect(checkBuild({ cpu: part('cpu', { socket: 'LGA1700' }), cooling: old })[0]).toMatchObject({ code: 'cooler_socket', status: 'fail', replace: 'cooling' })
    expect(checkBuild({ cpu: part('cpu', { socket: 'LGA1151' }), cooling: old })[0].status).toBe('pass')
  })

  test('TC-COMPAT-11: air cooler TDP and height; liquid radiator size', () => {
    const air = part('cooling', { coolerKind: 'air', coolerSockets: ['AM5'], coolerTdpW: 150, coolerHeightMm: 168 })
    const byCode = Object.fromEntries(checkBuild({
      cpu: part('cpu', { socket: 'AM5', cpuTdpW: 170 }), cooling: air, case: part('case', { maxCoolerHeightMm: 165, maxRadiatorMm: 240 }),
    }).map((c) => [c.code, c]))
    expect(byCode.cooler_tdp).toMatchObject({ status: 'fail', replace: 'cooling' })
    expect(byCode.cooler_height).toMatchObject({ status: 'fail', replace: 'case' })
    expect(byCode.radiator_size).toBeUndefined()

    const aio = part('cooling', { coolerKind: 'liquid', coolerSockets: ['AM5'], radiatorMm: 360 })
    const liquid = Object.fromEntries(checkBuild({
      cpu: part('cpu', { socket: 'AM5', cpuTdpW: 170 }), cooling: aio, case: part('case', { maxCoolerHeightMm: 165, maxRadiatorMm: 240 }),
    }).map((c) => [c.code, c]))
    expect(liquid.radiator_size).toMatchObject({ status: 'fail', replace: 'case' })
    expect(liquid.cooler_height).toBeUndefined()
    expect(liquid.cooler_tdp).toBeUndefined()
  })
})
