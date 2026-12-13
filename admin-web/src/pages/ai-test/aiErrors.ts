import axios from 'axios'

export type LoadState = 'idle' | 'loading' | 'success' | 'error'

export function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message ?? error.response?.data?.error
    if (error.response?.status === 503) {
      return 'ติดต่อบริการ AI ไม่ได้ — เปิด scripts/pc_builder/server.py (พอร์ต 8765) แล้วลองใหม่'
    }
    if (typeof message === 'string') return message
    if (!error.response) return 'เชื่อมต่อ Backend-web ไม่ได้'
    return `HTTP ${error.response.status}: เรียกบริการ AI ไม่สำเร็จ`
  }
  return error instanceof Error ? error.message : 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ'
}
