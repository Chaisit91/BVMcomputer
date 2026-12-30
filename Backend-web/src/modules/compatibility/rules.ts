import { PART_LABELS, type ShopPartCategory } from './categories'
import { boardRank, socketCovers, type PartFacts } from './partFacts'

// The compatibility rules, run over parts read from the database (partFacts.ts).
// Each rule looks at two parts and answers:
//   pass     the specs fit
//   fail     the specs say they can't work together
//   unknown  kept in the type for callers; rules no longer produce it (see missing())
// A rule whose parts aren't both in the build doesn't apply and gives nothing.
// A spec that is empty, "-", "N/A" or unreadable means the shop has no data for it:
// that rule passes (skipped), so parts without full specs can still be picked.

export type CheckStatus = 'pass' | 'fail' | 'unknown'

export interface RuleCheck {
  code: string
  status: CheckStatus
  /** A pass only because the shop has no data to check with: say so, don't call it confirmed. */
  skipped?: true
  /** The two parts checked, in the rule's order. */
  parts: [ShopPartCategory, ShopPartCategory]
  title: string
  detail: string
  /** What to do, for a fail or an unknown. */
  fix?: string
  /** The part to replace to clear a fail. */
  replace?: ShopPartCategory
}

type Build = Partial<Record<ShopPartCategory, PartFacts>>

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
      // Only air coolers list a TDP rating; for a CPU with no TDP on file there is nothing to compare.
      if (cooler.coolerKind !== 'air' || cpu.cpuTdpW === undefined) return null
      if (cooler.coolerTdpW === undefined) return missing('TDP', { part: cooler, value: cooler.coolerTdpW })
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
    code: 'memory_form',
    parts: ['motherboard', 'ram'],
    title: 'แบบของแรมกับเมนบอร์ด',
    run(_board, ram) {
      // Every board in the shop is a desktop board.
      if (!ram.notebookRam) return null
      return { status: 'fail', detail: 'แรมนี้เป็นแรมโน้ตบุ๊ก (SO-DIMM) ใส่เมนบอร์ดคอมตั้งโต๊ะไม่ได้', fix: 'เลือกแรมสำหรับคอมตั้งโต๊ะ', replace: 'ram' }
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

/** Every rule that applies to the build. */
export function checkBuild(build: Build): RuleCheck[] {
  const checks: RuleCheck[] = []
  for (const rule of RULES) {
    const [a, b] = rule.parts.map((key) => build[key])
    if (!a || !b) continue
    const result = rule.run(a, b)
    if (result) checks.push({ code: rule.code, parts: rule.parts, title: rule.title, ...result })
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
