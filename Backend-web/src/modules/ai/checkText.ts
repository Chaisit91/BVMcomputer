import type { AiCategory, AiCheck } from './ai.service'

// Thai wording for the PC-builder's check codes (originally ported from the service's old
// web workbench). Add an entry here when the service gains a rule.

const topicNames: Record<string, string> = {
  cpu_socket: 'socket ของ CPU กับเมนบอร์ด', cpu_support_bios: 'รายการ CPU ที่เมนบอร์ดรองรับ / BIOS',
  ram_generation: 'ชนิด DDR ของ RAM กับเมนบอร์ด', cpu_ram_generation: 'ชนิด DDR ที่ CPU รองรับ',
  ram_module_format: 'รูปแบบแผง RAM', ram_slot_count: 'จำนวนแผง RAM กับช่องบนเมนบอร์ด',
  board_memory_capacity: 'ความจุ RAM ที่เมนบอร์ดรองรับ', cpu_memory_capacity: 'ความจุ RAM ที่ CPU รองรับ',
  board_case_form: 'ขนาดเมนบอร์ดกับเคส', cooler_socket: 'ชุดยึด cooler กับ CPU',
  cooler_board_socket: 'ชุดยึด cooler กับเมนบอร์ด', cooler_height: 'ความสูง cooler กับเคส',
  cooling_capacity: 'ความสามารถระบายความร้อน', gpu_length: 'ความยาวการ์ดจอกับเคส',
  gpu_slots: 'ความหนาการ์ดจอกับเคส', gpu_clearance: 'พื้นที่รอบการ์ดจอและสายไฟ',
  psu_case_form: 'ขนาด PSU กับเคส', psu_length: 'ความยาว PSU กับเคส',
  psu_power_budget: 'กำลังไฟทั้งชุดกับ PSU', psu_recommended_wattage: 'วัตต์ PSU ที่แนะนำ',
  psu_power_lower_bound: 'กำลังไฟเบื้องต้นกับ PSU', psu_verified_load_exceeds_rating: 'กำลังไฟกับพิกัด PSU',
  cpu_power_connectors: 'สายไฟเลี้ยง CPU', board_main_power: 'สายไฟ 24-pin ของเมนบอร์ด',
  display_path: 'การต่อจอภาพ', m2_slot_count: 'จำนวน SSD M.2 กับช่องบนเมนบอร์ด',
  m2_interface_size: 'ชนิดและขนาด SSD M.2', sata_ports: 'จำนวนช่อง SATA', sata_power: 'สายไฟ SATA',
  gpu_pcie_slot: 'ช่อง PCIe สำหรับการ์ดจอ', gpu_slot_resources: 'การแชร์เลน PCIe',
  ram_ecc_registered: 'RAM ECC/Registered', mixed_memory_kits: 'การใช้ RAM ต่างชุดร่วมกัน',
  radiator_fit: 'พื้นที่ติดตั้งหม้อน้ำ', radiator_mount: 'ตำแหน่งยึดหม้อน้ำ',
  sata_shared_resources: 'ช่อง SATA ที่แชร์กับ M.2', m2_key_shared_resources: 'ช่อง M.2 และการแชร์เลน',
  gpu_power_connectors: 'สายไฟการ์ดจอ', gpu_6_8_pin: 'สายไฟ 6/8-pin ของการ์ดจอ',
  gpu_12vhpwr: 'สาย 12VHPWR ของการ์ดจอ', gpu_12v_2x6: 'สาย 12V-2x6 ของการ์ดจอ',
  cooler_ram_clearance: 'ระยะ cooler กับ RAM', rear_connectors: 'ขั้วต่อด้านหลังเมนบอร์ด',
}

// [what the build needs, what the other part allows, unit, category to change]
const limitNames: Record<string, [string, string, string, AiCategory]> = {
  psu_length: ['PSU ยาว', 'เคสรับได้', 'mm', 'psu'], gpu_length: ['การ์ดจอยาว', 'เคสรับได้', 'mm', 'gpu'],
  cooler_height: ['cooler สูง', 'เคสรับได้', 'mm', 'cpu_cooler'], ram_slot_count: ['RAM', 'เมนบอร์ดมี', 'แผง/ช่อง', 'ram'],
  board_memory_capacity: ['RAM รวม', 'เมนบอร์ดรับได้', 'GB', 'ram'], cpu_memory_capacity: ['RAM รวม', 'CPU รับได้', 'GB', 'ram'],
  cooler_ram_clearance: ['RAM สูง', 'cooler เว้นระยะได้', 'mm', 'cpu_cooler'], gpu_slots: ['การ์ดจอหนา', 'เคสมี', 'slot', 'gpu'],
  psu_power_budget: ['ต้องการ', 'PSU จ่ายได้', 'W', 'psu'], cpu_power_connectors: ['ต้องใช้สาย CPU', 'PSU มี', 'เส้น', 'psu'],
  board_main_power: ['ต้องใช้สาย 24-pin', 'PSU มี', 'เส้น', 'psu'], gpu_6_8_pin: ['การ์ดจอต้องใช้สาย 6/8-pin', 'PSU มี', 'เส้น', 'psu'],
  gpu_12vhpwr: ['ต้องใช้สาย 12VHPWR', 'PSU มี', 'เส้น', 'psu'], gpu_12v_2x6: ['ต้องใช้สาย 12V-2x6', 'PSU มี', 'เส้น', 'psu'],
  m2_slot_count: ['SSD M.2', 'เมนบอร์ดมีช่อง', 'ตัว', 'ssd'], sata_ports: ['อุปกรณ์ SATA', 'เมนบอร์ดมีช่อง', 'ช่อง', 'ssd'],
  sata_power: ['อุปกรณ์ SATA', 'PSU มีสาย', 'เส้น', 'psu'],
}

const COOLER_SOCKET = ['cooler_socket', 'cooler_board_socket']

function valueText(value: unknown): string {
  if (value == null || value === '' || (Array.isArray(value) && value.length === 0)) return 'ไม่มีข้อมูล'
  return Array.isArray(value) ? value.join(', ') : String(value)
}

function topicOf(c: AiCheck): string {
  return topicNames[c.code]
    ?? (c.code.startsWith('drive_bays_') ? 'ช่องใส่ไดรฟ์ในเคส' : c.code.startsWith('gpu_') ? 'การติดตั้งการ์ดจอ' : 'การติดตั้งอุปกรณ์')
}

export function checkTitle(c: AiCheck): string {
  if (['cpu_ram_registration', 'motherboard_ram_registration'].includes(c.code)) {
    return c.status === 'fail' ? 'ชนิด RAM (Registered/Unbuffered) ไม่ตรงกับแพลตฟอร์ม' : 'ชนิด RAM (Registered/Unbuffered)'
  }
  if (c.status === 'fail') {
    if (COOLER_SOCKET.includes(c.code)) return 'cooler ใช้กับ socket ที่เลือกไม่ได้'
    if (c.code === 'psu_length') return 'PSU ยาวเกินพื้นที่ในเคส'
    if (c.code === 'gpu_length') return 'การ์ดจอยาวเกินพื้นที่ในเคส'
    if (c.code === 'cooler_height') return 'cooler สูงเกินพื้นที่ในเคส'
    if (c.code === 'cpu_socket') return 'CPU กับเมนบอร์ดใช้ socket คนละแบบ'
    if (['ram_generation', 'cpu_ram_generation'].includes(c.code)) return 'RAM เป็น DDR คนละรุ่นกับที่รองรับ'
    if (c.code === 'psu_recommended_wattage') return 'PSU วัตต์ไม่พอสำหรับชุดนี้'
    return 'ใช้ร่วมกันไม่ได้: ' + topicOf(c)
  }
  if (c.status === 'unknown') return 'ข้อมูลยังไม่ครบ: ' + topicOf(c)
  if (c.status === 'advisory') return 'ตรวจตอนประกอบ: ' + topicOf(c)
  return topicOf(c) + (c.basis === 'estimate' ? ' (ประมาณการ)' : '')
}

export function checkReason(c: AiCheck): string {
  const values = c.observed_values ?? []
  const limit = limitNames[c.code]
  const comparison = c.comparison
  const e = c.estimate
  if (c.code === 'psu_recommended_wattage' && e) {
    return `แนะนำ PSU อย่างน้อย ${e.required_w}W (CPU ${e.cpu_w}W + การ์ดจอ ${e.gpu_w}W + อุปกรณ์อื่น ${e.allowance_w}W เผื่อ 25%)`
      + (c.status === 'fail' ? ` · PSU ที่เลือก ${valueText(comparison?.available)}W` : '')
  }
  if (c.code === 'psu_power_budget' && e) return `ประมาณการ ${e.total_w}W เผื่อ 25% = ${e.required_w}W`
  if (limit && comparison) {
    const [actual, maximum, unit] = limit
    return `${actual} ${valueText(comparison.required)}${comparison.required == null ? '' : ' ' + unit} · `
      + `${maximum} ${valueText(comparison.available)}${comparison.available == null ? '' : ' ' + unit}`
  }
  if (COOLER_SOCKET.includes(c.code) && values.length) return `cooler รองรับ ${valueText(values[0])} · ชุดของคุณใช้ ${valueText(values[1])}`
  if (c.code === 'cpu_socket' && values.length) return `CPU ใช้ ${valueText(values[0])} · เมนบอร์ดใช้ ${valueText(values[1])}`
  if (c.code === 'ram_generation' && values.length) return `RAM เป็น ${valueText(values[0])} · เมนบอร์ดรองรับ ${valueText(values[1])}`
  if (c.code === 'cpu_ram_generation' && values.length) return `CPU รองรับ ${valueText(values[0])} · RAM เป็น ${valueText(values[1])}`
  if (['psu_case_form', 'board_case_form'].includes(c.code) && values.length) {
    return `เคสรองรับ ${valueText(values[0])} · อุปกรณ์ที่เลือกเป็น ${valueText(values[1])}`
  }
  if (c.code === 'cpu_support_bios') {
    return c.status === 'fail' ? 'ผู้ผลิตระบุว่าเมนบอร์ดนี้ไม่รองรับ CPU รุ่นนี้' : 'ตรวจว่า CPU อยู่ในรายการรองรับของเมนบอร์ด และอัปเดต BIOS ก่อนประกอบ'
  }
  if (c.code === 'cooler_ram_clearance' && c.status === 'advisory') return 'ตรวจความสูงของ RAM ไม่ให้ชนกับฮีตซิงก์ของ cooler'
  if (c.status === 'advisory') return 'ข้อนี้ขึ้นกับรุ่นและการติดตั้งจริง ควรตรวจกับคู่มือตอนประกอบ'
  if (c.status === 'unknown') return 'ฐานข้อมูลยังไม่มีสเปกข้อนี้ครบ ไม่ได้แปลว่าใช้ไม่ได้'
  return c.detail ?? ''
}

export function checkAdvice(c: AiCheck): string | undefined {
  if (c.status === 'pass') return undefined
  if (c.status === 'unknown') return 'สอบถามแอดมินเพื่อยืนยันสเปกข้อนี้ก่อนสั่งซื้อ'
  if (c.status === 'advisory') return 'ตรวจกับคู่มือของอุปกรณ์ตอนประกอบ'
  if (c.code === 'cpu_socket') return 'เปลี่ยน CPU หรือเมนบอร์ดให้ใช้ socket เดียวกัน'
  if (['ram_generation', 'cpu_ram_generation'].includes(c.code)) return 'เลือก RAM ชนิด DDR ที่ CPU และเมนบอร์ดรองรับ'
  if (c.code === 'cpu_support_bios') return 'เลือก CPU ที่อยู่ในรายการรองรับของเมนบอร์ด'
  if (c.code.startsWith('psu_')) {
    return c.code === 'psu_length' ? `เลือก PSU ยาวไม่เกิน ${valueText(c.comparison?.available)} mm หรือเปลี่ยนเคส` : 'เลือก PSU วัตต์สูงขึ้น'
  }
  if (COOLER_SOCKET.includes(c.code)) return `เลือก cooler ที่รองรับ ${valueText(c.observed_values?.[1])}`
  if (c.code.includes('cooler')) return 'เลือก cooler ที่ขนาดพอดีกับเคสและ RAM'
  return 'เปลี่ยนอุปกรณ์ที่เกี่ยวข้อง'
}

/** Which part category to swap to resolve a failing check, when there's an obvious one. */
export function fixCategory(c: AiCheck): AiCategory | undefined {
  if (['cooler_socket', 'cooler_board_socket', 'cooler_height', 'cooler_ram_clearance'].includes(c.code)) return 'cpu_cooler'
  if (limitNames[c.code]) return limitNames[c.code][3]
  const fixed: Record<string, AiCategory> = {
    cpu_socket: 'motherboard', ram_generation: 'ram', cpu_ram_generation: 'ram', board_case_form: 'case',
    psu_case_form: 'psu', psu_recommended_wattage: 'psu', cpu_support_bios: 'cpu',
  }
  return fixed[c.code]
}
