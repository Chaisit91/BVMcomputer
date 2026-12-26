/** Time windows for narrowing a long list by when something last happened. */
export type DatePreset = 'all' | 'today' | '3d' | '7d' | '30d' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'lastYear' | 'month' | 'range'

export const datePresetOptions: { value: DatePreset; label: string }[] = [
  { value: 'all', label: 'ทุกช่วงเวลา' },
  { value: 'today', label: 'วันนี้' },
  { value: '3d', label: '3 วันที่ผ่านมา' },
  { value: '7d', label: '7 วันที่ผ่านมา' },
  { value: '30d', label: '30 วันที่ผ่านมา' },
  { value: 'thisMonth', label: 'เดือนนี้' },
  { value: 'lastMonth', label: 'เดือนที่แล้ว' },
  { value: 'thisYear', label: 'ปีนี้' },
  { value: 'lastYear', label: 'ปีที่แล้ว' },
  { value: 'month', label: 'เลือกเดือนเอง…' },
  { value: 'range', label: 'เลือกช่วงวันที่' },
]

const DAY = 24 * 60 * 60 * 1000

/** `month` is the "YYYY-MM" an `<input type="month">` gives; only used with the 'month' preset. */
/** `range` is two "YYYY-MM-DD" strings from `<input type="date">`, both days included; either may be empty (open-ended). */
export function inDateRange(iso: string, preset: DatePreset, month = '', now = new Date(), range: { from: string; to: string } = { from: '', to: '' }): boolean {
  if (preset === 'all') return true
  const at = new Date(iso).getTime()
  if (Number.isNaN(at)) return false
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const monthStart = (year: number, m: number) => new Date(year, m, 1).getTime()
  switch (preset) {
    case 'today':
      return at >= startOfToday.getTime()
    case '3d':
      return at >= now.getTime() - 3 * DAY
    case '7d':
      return at >= now.getTime() - 7 * DAY
    case '30d':
      return at >= now.getTime() - 30 * DAY
    case 'thisMonth':
      return at >= monthStart(now.getFullYear(), now.getMonth())
    case 'lastMonth':
      return at >= monthStart(now.getFullYear(), now.getMonth() - 1) && at < monthStart(now.getFullYear(), now.getMonth())
    case 'thisYear':
      return at >= new Date(now.getFullYear(), 0, 1).getTime()
    case 'lastYear':
      return at >= new Date(now.getFullYear() - 1, 0, 1).getTime() && at < new Date(now.getFullYear(), 0, 1).getTime()
    case 'range': {
      const day = (value: string, offset: number) => {
        const [y, m, d] = value.split('-').map(Number)
        return new Date(y, m - 1, d + offset).getTime()
      }
      if (range.from && at < day(range.from, 0)) return false
      if (range.to && at >= day(range.to, 1)) return false
      return true
    }
    case 'month': {
      const [year, m] = month.split('-').map(Number)
      if (!year || !m) return true // no month picked yet: show everything instead of nothing
      return at >= monthStart(year, m - 1) && at < monthStart(year, m)
    }
  }
}
