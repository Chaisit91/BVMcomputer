// Cpu is the one dedicated model whose columns are raw numbers — every other
// category's public-facing fields are already admin-entered display strings
// (EAV ProductSpecValue.value), so only these need unit formatting.
export const formatMb = (n: number) => `${n} MB`
export const formatWatts = (n: number) => `${n} W`
export const formatClockRange = (baseGhz: number, turboGhz: number) => `${baseGhz} - ${turboGhz} GHz`

export function formatWarrantyMonths(months: number): string {
  if (months <= 0) return 'ไม่มีการรับประกัน'
  return months % 12 === 0 ? `รับประกันศูนย์ ${months / 12} ปี` : `รับประกันศูนย์ ${months} เดือน`
}
