// The interface is written in Thai, and the Thai text itself is the key: src/i18n/en.json maps it to English
// (`{0}`, `{1}` stand for values). Translation happens as elements are created (jsx-runtime.ts), so pages
// need no changes. Text without an entry, like a customer's name, is shown as it is.
// After adding Thai text: `npm run i18n` lists what still needs English.
export type Language = 'th' | 'en'

const STORAGE_KEY = 'bvm.language'
// Not ฿, which sits between the Thai letters in Unicode.
const THAI = /[ก-ฺเ-๛]/

function stored(): Language {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'th'
  } catch {
    return 'th' // storage blocked by the browser
  }
}

let current: Language = stored()
let exact: Map<string, string> | null = null
let patterns: { test: RegExp; english: string }[] = []
const cache = new Map<string, string>()

export const getLanguage = () => current
/** For dates: Thai with the Buddhist year, or English with the Gregorian one. */
export const locale = () => (current === 'en' ? 'en-GB' : 'th-TH')

async function load() {
  if (exact) return
  const entries = Object.entries((await import('./en.json')).default as Record<string, string>)
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  exact = new Map(entries)
  patterns = entries
    .filter(([thai]) => thai.includes('{0}'))
    // The most specific sentence wins over a loose one such as "{0} ชิ้น".
    .sort(([a], [b]) => b.replace(/\{\d\}/g, '').length - a.replace(/\{\d\}/g, '').length)
    .map(([thai, english]) => ({ test: new RegExp(`^${thai.split(/\{\d\}/).map(escape).join('([^]*?)')}$`), english }))
}

/** Before the first render, so an English admin never sees a flash of Thai. */
export async function startLanguage() {
  document.documentElement.lang = current
  if (current === 'en') await load().catch(() => { current = 'th' })
}

export async function setLanguage(next: Language) {
  if (next === 'en') await load()
  current = next
  document.documentElement.lang = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Not remembered next time, but still switched now.
  }
}

export function t(text: string): string {
  if (current === 'th' || !exact || !THAI.test(text)) return text
  const known = cache.get(text)
  if (known !== undefined) return known
  const key = text.trim()
  let english = exact.get(key)
  if (english === undefined) {
    for (const pattern of patterns) {
      const match = pattern.test.exec(key)
      if (!match) continue
      english = pattern.english.replace(/\{(\d)\}/g, (_, slot) => t(match[Number(slot) + 1]))
      break
    }
  }
  const result = english === undefined ? text : text.replace(key, () => english)
  if (cache.size > 5000) cache.clear()
  cache.set(text, result)
  return result
}
