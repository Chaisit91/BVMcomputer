// A leading = + - @ (or a tab/CR) makes Excel run the cell as a formula, and customers
// choose some of these values (names, notes) — so such cells get a quote in front.
function cell(value: string | number): string {
  let text = String(value)
  // Also after leading blanks, with full-width look-alikes, and after a ";" or tab: some Excel locales split there.
  text = text.replace(/(^|[;\t\r\n])([ \t]*)(?=[=+\-@＝＋－＠])/g, "$1$2'")
  if (/^[\t\r\n]/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Downloads rows as a UTF-8 CSV that Excel opens with Thai text intact (hence the BOM). */
export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const body = [header, ...rows].map((row) => row.map((value) => cell(typeof value === 'string' ? unmark(t(value)) : value)).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', body], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}import { t, unmark } from '../i18n'


