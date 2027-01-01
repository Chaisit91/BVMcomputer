import { PART_LABELS, type ShopPartCategory } from './categories'
import { boardRank, socketCovers, type PartFacts } from './partFacts'

// The compatibility rules, run over parts read from the database (partFacts.ts).
// Each rule looks at two parts and answers:
//   pass     the specs fit
//   fail     the specs say they can't work together
//   unknown  can work, but the customer has to know or confirm something first (shown as a warning)
// A rule whose parts aren't both in the build doesn't apply and gives nothing.
// Most rules look at two parts (RULES); the ones that depend on one part alone, on three, or on a
// part that is missing look at the whole build (BUILD_RULES).
// A spec that is empty, "-", "N/A" or unreadable means the shop has no data for it:
// that rule passes (skipped), so parts without full specs can still be picked.

export type CheckStatus = 'pass' | 'fail' | 'unknown'

export interface RuleCheck {
  code: string
  status: CheckStatus
  /** A pass only because the shop has no data to check with: say so, don't call it confirmed. */
  skipped?: true
  /** True for the whole build but not a reason to mark one part while browsing (see no_display). */
  buildOnly?: true
  /** The parts checked, in the rule's order. */
  parts: ShopPartCategory[]
  title: string
  detail: string
  /** What to do, for a fail or an unknown. */
  fix?: string
  /** The part to replace to clear a fail. */
  replace?: ShopPartCategory
}

export type Build = Partial<Record<ShopPartCategory, PartFacts>>

interface Rule {
  code: string
  parts: [ShopPartCategory, ShopPartCategory]
  title: string
  /** null when the rule doesn't concern these parts (e.g. a cooler-height rule and a liquid cooler). */
  run(a: PartFacts, b: PartFacts): Omit<RuleCheck, 'code' | 'parts' | 'title'> | null
}

/** A pass that says which part has no data for this rule, so the rule was skipped. */
function missing(field: string, ...parts: { part: PartFacts; value: unknown }[]) {
  const names = parts.filter((p) => p.value === undefined).map((p) => `${PART_LABELS[p.part.category]} (${p.part.name})`)
  return {
    status: 'pass' as const,
    skipped: true as const,
    detail: `ไม่มีข้อมูล ${field} ของ ${names.join(' และ ')} จึงข้ามการตรวจข้อนี้`,
  }
}

const SIZE_NAMES = { ITX: 'Mini-ITX', MATX: 'Micro-ATX', ATX: 'ATX', EATX: 'E-ATX' }

const RULES: Rule[] = [
  {
    code: 'cooler_socket',
    parts: ['cpu', 'cooling'],
    title: 'Socket ของ CPU กับชุดระบายความร้อน',
    run(cpu, cooler) {
      const sockets = cooler.coolerSockets?.length ? cooler.coolerSockets : undefined
      if (!cpu.socket || !sockets) return missing('Socket', { part: cpu, value: cpu.socket }, { part: cooler, value: sockets })
      if (cpu.socket === 'LGA1851' && !sockets.includes('LGA1851') && sockets.includes('LGA1700')) {
        return { status: 'pass', detail: 'ชุดระบายความร้อนรองรับ LGA1700 ซึ่งใช้รูยึดตำแหน่งเดียวกับ LGA1851' }
      }
      if (sockets.some((entry) => socketCovers(entry, cpu.socket!))) return { status: 'pass', detail: `ชุดระบายความร้อนรองรับ Socket ${cpu.socket}` }
      return {
        status: 'fail',
        detail: `CPU ใช้ Socket ${cpu.socket} แต่ชุดระบายความร้อนรองรับ ${sockets.join(', ')}`,
        fix: `เลือกชุดระบายความร้อนที่รองรับ Socket ${cpu.socket}`,
        replace: 'cooling',
      }
    },
  },
  {
    code: 'cooler_tdp',
    parts: ['cpu', 'cooling'],
    title: 'TDP ของ CPU กับชุดระบายความร้อน',
    run(cpu, cooler) {
      const peak = cpu.cpuPeakW
      if (cooler.coolerKind === 'liquid') {
        // Liquid coolers list no rating. A CPU this hot is normally paired with a 280 or 360 mm radiator.
        if (!peak || peak < HOT_CPU_W || !cooler.radiatorMm || cooler.radiatorMm > 240) return null
        return {
          status: 'unknown',
          detail: `CPU ใช้ไฟสูงสุดราว ${peak}W หม้อน้ำ ${cooler.radiatorMm} mm อาจระบายไม่ทัน CPU จะลดความเร็วเมื่อใช้งานหนัก`,
          fix: 'แนะนำชุดน้ำ 280 หรือ 360 mm',
          replace: 'cooling',
        }
      }
      if (cooler.coolerKind !== 'air') return null
      if (cpu.cpuTdpW === undefined || cooler.coolerTdpW === undefined) {
        return missing('TDP', { part: cpu, value: cpu.cpuTdpW }, { part: cooler, value: cooler.coolerTdpW })
      }
      if (cooler.coolerTdpW >= cpu.cpuTdpW && peak && peak > cooler.coolerTdpW) {
        return {
          status: 'unknown',
          detail: `ชุดระบายความร้อนรองรับ ${cooler.coolerTdpW}W แต่ CPU ใช้ไฟสูงสุดราว ${peak}W อาจลดความเร็วเมื่อใช้งานหนัก`,
          fix: `แนะนำชุดระบายความร้อนที่รองรับ ${peak}W ขึ้นไป หรือชุดน้ำ`,
          replace: 'cooling',
        }
      }
      if (cooler.coolerTdpW >= cpu.cpuTdpW) return { status: 'pass', detail: `ชุดระบายความร้อนรองรับ ${cooler.coolerTdpW}W ไม่ต่ำกว่า TDP ของ CPU (${cpu.cpuTdpW}W)` }
      return {
        status: 'fail',
        detail: `CPU มี TDP ${cpu.cpuTdpW}W แต่ชุดระบายความร้อนรองรับ ${cooler.coolerTdpW}W`,
        fix: `เลือกชุดระบายความร้อนที่รองรับ ${cpu.cpuTdpW}W ขึ้นไป`,
        replace: 'cooling',
      }
    },
  },
  {
    code: 'cooler_height',
    parts: ['cooling', 'case'],
    title: 'ความสูงซิงค์ลมกับเคส',
    run(cooler, pcCase) {
      if (cooler.coolerKind !== 'air') return null
      if (cooler.coolerHeightMm === undefined || pcCase.maxCoolerHeightMm === undefined) {
        return missing('ความสูงซิงค์ลม (Dimensions / CPU Cooler Support)', { part: cooler, value: cooler.coolerHeightMm }, { part: pcCase, value: pcCase.maxCoolerHeightMm })
      }
      if (cooler.coolerHeightMm <= pcCase.maxCoolerHeightMm) {
        return { status: 'pass', detail: `ซิงค์ลมสูง ${cooler.coolerHeightMm} mm เคสรองรับได้ถึง ${pcCase.maxCoolerHeightMm} mm` }
      }
      return {
        status: 'fail',
        detail: `ซิงค์ลมสูง ${cooler.coolerHeightMm} mm แต่เคสรองรับได้ถึง ${pcCase.maxCoolerHeightMm} mm`,
        fix: 'เลือกซิงค์ลมที่เตี้ยกว่านี้ หรือเคสที่รองรับซิงค์ลมสูงกว่านี้',
        replace: 'case',
      }
    },
  },
  {
    code: 'radiator_size',
    parts: ['cooling', 'case'],
    title: 'ขนาดหม้อน้ำกับเคส',
    run(cooler, pcCase) {
      if (cooler.coolerKind !== 'liquid') return null
      if (cooler.radiatorMm === undefined || pcCase.maxRadiatorMm === undefined) {
        return missing('ขนาดหม้อน้ำ (Radiator Dimensions / Radiator Support)', { part: cooler, value: cooler.radiatorMm }, { part: pcCase, value: pcCase.maxRadiatorMm })
      }
      if (cooler.radiatorMm <= pcCase.maxRadiatorMm) {
        return { status: 'pass', detail: `หม้อน้ำ ${cooler.radiatorMm} mm เคสรองรับได้ถึง ${pcCase.maxRadiatorMm} mm` }
      }
      return {
        status: 'fail',
        detail: `หม้อน้ำ ${cooler.radiatorMm} mm แต่เคสรองรับได้ถึง ${pcCase.maxRadiatorMm} mm`,
        fix: `เลือกเคสที่รองรับหม้อน้ำ ${cooler.radiatorMm} mm หรือชุดน้ำที่เล็กลง`,
        replace: 'case',
      }
    },
  },
  {
    code: 'cpu_socket',
    parts: ['cpu', 'motherboard'],
    title: 'Socket ของ CPU กับเมนบอร์ด',
    run(cpu, board) {
      if (!cpu.socket || !board.socket) return missing('Socket', { part: cpu, value: cpu.socket }, { part: board, value: board.socket })
      if (cpu.socket === board.socket) return { status: 'pass', detail: `ใช้ Socket ${cpu.socket} ตรงกัน` }
      return {
        status: 'fail',
        detail: `CPU ใช้ Socket ${cpu.socket} แต่เมนบอร์ดเป็น ${board.socket}`,
        fix: `เลือกเมนบอร์ด Socket ${cpu.socket} หรือเปลี่ยน CPU ให้ตรงกับเมนบอร์ด`,
        replace: 'motherboard',
      }
    },
  },
  {
    code: 'memory_type',
    parts: ['motherboard', 'ram'],
    title: 'ชนิดแรมกับเมนบอร์ด',
    run(board, ram) {
      if (!board.memoryType || !ram.memoryType) return missing('Memory Type', { part: board, value: board.memoryType }, { part: ram, value: ram.memoryType })
      if (board.memoryType === ram.memoryType) return { status: 'pass', detail: `เป็น ${ram.memoryType} ตรงกัน` }
      return {
        status: 'fail',
        detail: `เมนบอร์ดรองรับ ${board.memoryType} แต่แรมเป็น ${ram.memoryType}`,
        fix: `เลือกแรม ${board.memoryType}`,
        replace: 'ram',
      }
    },
  },
  {
    code: 'memory_capacity',
    parts: ['motherboard', 'ram'],
    title: 'ความจุแรมกับเมนบอร์ด',
    run(board, ram) {
      if (!board.maxMemoryGb || !ram.ramGb || ram.ramGb <= board.maxMemoryGb) return null
      return {
        status: 'fail',
        detail: `แรมชุดนี้รวม ${ram.ramGb}GB แต่เมนบอร์ดรองรับสูงสุด ${board.maxMemoryGb}GB`,
        fix: `เลือกแรมรวมไม่เกิน ${board.maxMemoryGb}GB`,
        replace: 'ram',
      }
    },
  },
  {
    code: 'memory_slots',
    parts: ['motherboard', 'ram'],
    title: 'จำนวนช่องแรม',
    run(board, ram) {
      if (!board.ramSlots || !ram.ramSticks || ram.ramSticks <= board.ramSlots) return null
      return {
        status: 'fail',
        detail: `แรมชุดนี้มี ${ram.ramSticks} แถว แต่เมนบอร์ดมี ${board.ramSlots} ช่อง`,
        fix: `เลือกแรมไม่เกิน ${board.ramSlots} แถว`,
        replace: 'ram',
      }
    },
  },
  {
    code: 'board_size',
    parts: ['motherboard', 'case'],
    title: 'ขนาดเมนบอร์ดกับเคส',
    run(board, pcCase) {
      if (!board.boardSize || !pcCase.maxBoardSize) {
        return missing('ขนาดเมนบอร์ด (Form Factor / Mainboard Support)', { part: board, value: board.boardSize }, { part: pcCase, value: pcCase.maxBoardSize })
      }
      // "E-ATX" covers boards from 257 to 330 mm wide, so the real width decides where the case gives one.
      const depth = board.boardSize === 'EATX' && pcCase.maxBoardSize === 'EATX' ? board.boardDepthMm : undefined
      if (depth && pcCase.maxBoardDepthMm && depth > pcCase.maxBoardDepthMm) {
        return {
          status: 'fail',
          detail: `เมนบอร์ด E-ATX กว้าง ${depth} mm แต่เคสรองรับได้ถึง ${pcCase.maxBoardDepthMm} mm`,
          fix: `เลือกเคสที่รองรับเมนบอร์ดกว้าง ${depth} mm หรือเมนบอร์ดที่เล็กลง`,
          replace: 'case',
        }
      }
      if (depth && depth > USUAL_EATX_MM && !pcCase.maxBoardDepthMm) {
        return {
          status: 'unknown',
          detail: `เมนบอร์ด E-ATX กว้าง ${depth} mm แต่สเปคเคสไม่ได้บอกว่ารับได้กว้างเท่าไร`,
          fix: 'สอบถามแอดมินก่อนสั่งซื้อ หรือเลือกเคสที่ระบุความกว้าง',
          replace: 'case',
        }
      }
      if (boardRank(board.boardSize) <= boardRank(pcCase.maxBoardSize)) {
        return { status: 'pass', detail: `เคสรองรับเมนบอร์ดได้ถึง ${SIZE_NAMES[pcCase.maxBoardSize]} ใส่บอร์ด ${SIZE_NAMES[board.boardSize]} ได้` }
      }
      return {
        status: 'fail',
        detail: `เมนบอร์ดเป็น ${SIZE_NAMES[board.boardSize]} แต่เคสรองรับได้ถึง ${SIZE_NAMES[pcCase.maxBoardSize]}`,
        fix: `เลือกเคสที่รองรับ ${SIZE_NAMES[board.boardSize]} หรือเมนบอร์ดที่เล็กลง`,
        replace: 'case',
      }
    },
  },
  {
    code: 'gpu_length',
    parts: ['gpu', 'case'],
    title: 'ความยาวการ์ดจอกับเคส',
    run(gpu, pcCase) {
      if (gpu.gpuLengthMm === undefined || pcCase.maxGpuLengthMm === undefined) {
        return missing('ความยาวการ์ดจอ (Dimension / VGA Support)', { part: gpu, value: gpu.gpuLengthMm }, { part: pcCase, value: pcCase.maxGpuLengthMm })
      }
      if (gpu.gpuLengthMm <= pcCase.maxGpuLengthMm) {
        return { status: 'pass', detail: `การ์ดจอยาว ${gpu.gpuLengthMm} mm เคสรองรับได้ถึง ${pcCase.maxGpuLengthMm} mm` }
      }
      return {
        status: 'fail',
        detail: `การ์ดจอยาว ${gpu.gpuLengthMm} mm แต่เคสรองรับได้ถึง ${pcCase.maxGpuLengthMm} mm`,
        fix: 'เลือกเคสที่ใส่การ์ดจอยาวได้มากกว่านี้ หรือการ์ดจอที่สั้นลง',
        replace: 'case',
      }
    },
  },
  {
    code: 'psu_wattage',
    parts: ['gpu', 'psu'],
    title: 'กำลังไฟ PSU กับการ์ดจอ',
    run(gpu, psu) {
      if (gpu.recommendedPsuW === undefined || psu.psuW === undefined) {
        return missing('กำลังไฟ (Power Requirement / Continuous Power)', { part: gpu, value: gpu.recommendedPsuW }, { part: psu, value: psu.psuW })
      }
      if (psu.psuW >= gpu.recommendedPsuW) {
        return { status: 'pass', detail: `PSU ${psu.psuW}W ไม่ต่ำกว่าที่การ์ดจอแนะนำ (${gpu.recommendedPsuW}W)` }
      }
      return {
        status: 'fail',
        detail: `การ์ดจอแนะนำ PSU อย่างน้อย ${gpu.recommendedPsuW}W แต่ PSU ที่เลือกเป็น ${psu.psuW}W`,
        fix: `เลือก PSU ${gpu.recommendedPsuW}W ขึ้นไป`,
        replace: 'psu',
      }
    },
  },
]

// A CPU drawing this much under load needs more than a 240 mm radiator.
const HOT_CPU_W = 250
// Most cases that say just "E-ATX" mean boards up to 12 x 10.9 inches.
const USUAL_EATX_MM = 277
// Space a front radiator with its fans takes from the card: 27 + 25 mm and a little air.
const FRONT_RADIATOR_MM = 55

interface BuildRule {
  code: string
  parts: ShopPartCategory[]
  title: string
  buildOnly?: true
  /** `parts` in the answer: when this outcome depends on other parts than the rule's usual ones. */
  run(build: Build): (Omit<RuleCheck, 'code' | 'parts' | 'title' | 'buildOnly'> & { parts?: ShopPartCategory[] }) | null
}

const BUILD_RULES: BuildRule[] = [
  {
    code: 'no_display',
    parts: ['cpu', 'gpu'],
    title: 'การแสดงผลออกจอ',
    // The card is often simply not picked yet, so CPUs aren't marked for it while browsing.
    buildOnly: true,
    run({ cpu, gpu }) {
      if (!cpu || gpu || cpu.hasIgpu !== false) return null
      return { status: 'unknown', detail: 'CPU รุ่นนี้ไม่มีกราฟิกในตัว ถ้าไม่ใส่การ์ดจอ เครื่องจะไม่มีภาพขึ้นจอ', fix: 'เลือกการ์ดจอเพิ่ม หรือใช้การ์ดจอที่มีอยู่แล้ว' }
    },
  },
  {
    code: 'memory_form',
    parts: ['ram'],
    title: 'แบบของแรม',
    run({ ram }) {
      // Every board in the shop is a desktop board.
      if (!ram?.notebookRam) return null
      return { status: 'fail', detail: 'แรมนี้เป็นแรมโน้ตบุ๊ก (SO-DIMM) ใส่เมนบอร์ดคอมตั้งโต๊ะไม่ได้', fix: 'เลือกแรมสำหรับคอมตั้งโต๊ะ', replace: 'ram' }
    },
  },
  {
    code: 'back_connect',
    parts: ['motherboard', 'case'],
    title: 'เมนบอร์ดเสียบสายด้านหลังกับเคส',
    run({ motherboard, case: pcCase }) {
      if (!motherboard?.backConnect || !pcCase) return null
      if (pcCase.backConnectReady) return { status: 'pass', detail: 'เคสรุ่นนี้ทำมาสำหรับเมนบอร์ดที่เสียบสายด้านหลัง' }
      return {
        status: 'unknown',
        detail: 'เมนบอร์ดรุ่นนี้เสียบสายด้านหลัง ต้องใช้เคสที่เจาะช่องไว้ให้ แต่สเปคเคสไม่ได้ระบุว่ารองรับ',
        fix: 'สอบถามแอดมินก่อนสั่งซื้อ หรือเลือกเคสที่รองรับ Back-Connect',
        replace: 'case',
      }
    },
  },
  {
    code: 'gpu_plugs',
    parts: ['gpu', 'psu'],
    title: 'หัวต่อไฟการ์ดจอกับ PSU',
    run({ gpu, psu }) {
      if (!gpu?.gpuPlugs || !psu?.psuPlugs) return null
      const { pin16, pin8, adapter8 } = gpu.gpuPlugs
      const has = psu.psuPlugs
      if (pin16 && has.pin16) return { status: 'pass', detail: 'PSU มีหัว 16-pin สำหรับการ์ดจอ' }
      const need = pin16 ? adapter8 : pin8
      if (has.pin8 >= need) {
        return { status: 'pass', detail: pin16 ? `PSU ไม่มีหัว 16-pin แต่มีหัว 8-pin ${has.pin8} หัว ใช้ผ่านอแดปเตอร์ที่มากับการ์ดจอได้` : `การ์ดจอใช้หัว 8-pin ${need} หัว PSU มี ${has.pin8} หัว` }
      }
      // The counts on PSU sheets are sometimes cables, each with two plugs: ask, don't refuse.
      return {
        status: 'unknown',
        detail: `การ์ดจอใช้หัว 8-pin ${need} หัว${pin16 ? ' (ผ่านอแดปเตอร์)' : ''} แต่สเปค PSU ระบุไว้ ${has.pin8} หัว`,
        fix: 'เลือก PSU ที่มีหัวต่อพอ หรือสอบถามแอดมินก่อนสั่งซื้อ',
        replace: 'psu',
      }
    },
  },
  {
    code: 'gpu_length_condition',
    parts: ['gpu', 'case', 'psu'],
    title: 'ความยาวการ์ดจอกับ PSU และเคส',
    run({ gpu, case: pcCase, psu }) {
      if (!gpu?.gpuLengthMm || !pcCase || !psu?.psuSize) return null
      const limit = pcCase.gpuLengthConditions?.find((c) => /ATX PSU/i.test(c.when))
      if (!limit || gpu.gpuLengthMm > (pcCase.maxGpuLengthMm ?? Infinity)) return null
      if (psu.psuSize === 'SFX' || gpu.gpuLengthMm <= limit.mm) return { status: 'pass', detail: `การ์ดจอยาว ${gpu.gpuLengthMm} mm ใส่กับ PSU ขนาดนี้ในเคสได้` }
      return {
        status: 'fail',
        detail: `เคสนี้เมื่อใช้ PSU ขนาด ATX ใส่การ์ดจอได้ยาวไม่เกิน ${limit.mm} mm แต่การ์ดจอยาว ${gpu.gpuLengthMm} mm`,
        fix: 'เลือก PSU ขนาด SFX การ์ดจอที่สั้นลง หรือเคสที่ใหญ่ขึ้น',
        replace: 'psu',
      }
    },
  },
  {
    code: 'gpu_length_note',
    parts: ['gpu', 'case'],
    title: 'เงื่อนไขความยาวการ์ดจอของเคส',
    run({ gpu, case: pcCase }) {
      if (!gpu?.gpuLengthMm || !pcCase || gpu.gpuLengthMm > (pcCase.maxGpuLengthMm ?? Infinity)) return null
      const limit = pcCase.gpuLengthConditions?.find((c) => !/ATX PSU/i.test(c.when) && gpu.gpuLengthMm! > c.mm)
      if (!limit) return null
      const when = /power cover/i.test(limit.when) ? 'ใส่ฝาครอบ PSU' : /fan/i.test(limit.when) ? 'ใช้พัดลมที่ติดมากับเคส' : `(${limit.when})`
      return {
        status: 'unknown',
        detail: `การ์ดจอยาว ${gpu.gpuLengthMm} mm แต่ถ้า${when} เคสจะรับได้แค่ ${limit.mm} mm`,
        fix: `ต้องถอดออกก่อนจึงจะใส่การ์ดจอนี้ได้ หรือเลือกการ์ดจอไม่เกิน ${limit.mm} mm`,
        replace: 'case',
      }
    },
  },
  {
    code: 'front_radiator_gpu',
    parts: ['cooling', 'gpu', 'case'],
    title: 'หม้อน้ำด้านหน้ากับการ์ดจอ',
    run({ cooling, gpu, case: pcCase }) {
      const size = cooling?.radiatorMm
      if (!size || !gpu?.gpuLengthMm || !pcCase?.maxGpuLengthMm || gpu.gpuLengthMm > pcCase.maxGpuLengthMm) return null
      const spots = (pcCase.radiatorSpots ?? []).filter((spot) => spot.maxMm >= size)
      if (!spots.length || spots.some((spot) => spot.where !== 'front')) return null
      const left = pcCase.maxGpuLengthMm - FRONT_RADIATOR_MM
      if (gpu.gpuLengthMm <= left) return { status: 'pass', detail: `ใส่หม้อน้ำ ${size} mm ด้านหน้าแล้ว ยังเหลือที่ให้การ์ดจอราว ${left} mm` }
      return {
        status: 'unknown',
        detail: `เคสนี้ใส่หม้อน้ำ ${size} mm ได้เฉพาะด้านหน้า จะเหลือที่ให้การ์ดจอราว ${left} mm แต่การ์ดจอยาว ${gpu.gpuLengthMm} mm อาจชนกัน`,
        fix: 'เลือกชุดน้ำที่เล็กลง การ์ดจอที่สั้นลง หรือเคสที่ใส่หม้อน้ำด้านบนได้',
        replace: 'case',
      }
    },
  },
  {
    code: 'gpu_radiator',
    parts: ['gpu', 'case'],
    title: 'หม้อน้ำของการ์ดจอกับเคส',
    run({ gpu, case: pcCase, cooling }) {
      const size = gpu?.gpuRadiatorMm
      if (!size || !pcCase) return null
      if (pcCase.maxRadiatorMm === undefined) return missing('ขนาดหม้อน้ำที่รองรับ (Radiator Support)', { part: pcCase, value: undefined })
      if (size > pcCase.maxRadiatorMm) {
        return { status: 'fail', detail: `การ์ดจอมีหม้อน้ำ ${size} mm ของตัวเอง แต่เคสรองรับได้ถึง ${pcCase.maxRadiatorMm} mm`, fix: `เลือกเคสที่รองรับหม้อน้ำ ${size} mm`, replace: 'case' }
      }
      const spots = (pcCase.radiatorSpots ?? []).filter((spot) => spot.maxMm >= size).length
      if ((cooling?.radiatorMm ?? 0) >= 360 && spots === 1) {
        return { parts: ['gpu', 'case', 'cooling'], status: 'fail', detail: `การ์ดจอและชุดน้ำ CPU ต้องใช้ที่ติดหม้อน้ำ ${size} mm คนละจุด แต่เคสนี้มีจุดเดียว`, fix: 'เลือกเคสที่ใส่หม้อน้ำ 360 mm ได้ 2 จุด หรือชุดระบายความร้อน CPU ที่เล็กลง', replace: 'case' }
      }
      return { status: 'pass', detail: `เคสมีที่ติดหม้อน้ำ ${size} mm ของการ์ดจอ` }
    },
  },
  {
    code: 'gpu_cooling',
    parts: ['gpu'],
    title: 'ระบบระบายความร้อนของการ์ดจอ',
    run({ gpu }) {
      if (gpu?.gpuSpecial === 'water-block') return { status: 'unknown', detail: 'การ์ดจอรุ่นนี้มีแค่บล็อกน้ำ ไม่มีพัดลม ต้องต่อกับชุดน้ำเปิด (Custom Loop) ซึ่งไม่รวมอยู่ในสเปคนี้', fix: 'เลือกการ์ดจอรุ่นที่มีพัดลม ถ้าไม่ได้ต่อชุดน้ำเปิดเอง' }
      if (gpu?.gpuSpecial === 'server') return { status: 'unknown', detail: 'การ์ดจอรุ่นนี้ทำมาสำหรับเซิร์ฟเวอร์ ไม่มีพัดลมในตัว ต้องมีลมเป่าผ่านตลอด', fix: 'สอบถามแอดมินก่อนใช้กับคอมตั้งโต๊ะทั่วไป' }
      return null
    },
  },
]

/** Every rule that applies to the build. */
export function checkBuild(build: Build): RuleCheck[] {
  const checks: RuleCheck[] = []
  for (const rule of RULES) {
    const [a, b] = rule.parts.map((key) => build[key])
    if (!a || !b) continue
    const result = rule.run(a, b)
    if (result) checks.push({ code: rule.code, parts: rule.parts, title: rule.title, ...result })
  }
  for (const rule of BUILD_RULES) {
    const result = rule.run(build)
    if (result) checks.push({ code: rule.code, parts: rule.parts, title: rule.title, ...(rule.buildOnly && { buildOnly: true as const }), ...result })
  }
  return checks
}

/** The checks that involve a part of `category`. */
export function checksFor(checks: RuleCheck[], category: ShopPartCategory): RuleCheck[] {
  return checks.filter((check) => check.parts.includes(category))
}

/** One status for a set of checks: any fail wins, then any unknown; null when none apply. */
export function overallStatus(checks: RuleCheck[]): CheckStatus | null {
  if (!checks.length) return null
  if (checks.some((c) => c.status === 'fail')) return 'fail'
  if (checks.some((c) => c.status === 'unknown')) return 'unknown'
  return 'pass'
}
