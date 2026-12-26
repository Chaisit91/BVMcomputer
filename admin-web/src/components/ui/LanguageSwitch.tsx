import { useState } from 'react'
import { getLanguage, setLanguage, type Language } from '../../i18n'

const options: { value: Language; short: string; name: string }[] = [
  { value: 'th', short: 'TH', name: 'ภาษาไทย' },
  { value: 'en', short: 'EN', name: 'English' },
]

/** Lives on the blue menus and the login screen. Each language is named in itself, so either reader finds theirs. */
export function LanguageSwitch({ className = '' }: { className?: string }) {
  const [target, setTarget] = useState<Language>(getLanguage())

  const choose = async (next: Language) => {
    if (next === target) return
    setTarget(next) // the marker slides at once, while the texts load
    try {
      await setLanguage(next)
      window.dispatchEvent(new Event('bvm:language'))
    } catch {
      setTarget(getLanguage())
    }
  }

  return (
    <div role="group" aria-label="Language" className={`relative inline-grid h-8 shrink-0 grid-cols-2 rounded-md border border-white/20 bg-white/5 text-xs font-semibold ${className}`}>
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1/2 rounded-sm bg-white transition-transform duration-200 ease-out ${target === 'en' ? 'translate-x-full' : ''}`}
      />
      {options.map(({ value, short, name }) => (
        <button
          key={value}
          type="button"
          lang={value}
          title={name}
          aria-label={name}
          aria-pressed={target === value}
          onClick={() => void choose(value)}
          className={`relative w-9 rounded-sm ${target === value ? 'text-chrome' : 'text-gray-300 hover:text-white'}`}
        >
          {short}
        </button>
      ))}
    </div>
  )
}
