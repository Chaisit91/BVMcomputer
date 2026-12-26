import { getLanguage } from '../../i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FiCalendar, FiChevronLeft, FiChevronRight, FiClock } from 'react-icons/fi'

/** Thai shows the Buddhist year. */
const yearOffset = () => (getLanguage() === 'th' ? 543 : 0)

const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']
const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']
const pad = (n: number) => String(n).padStart(2, '0')

// The form value is "yyyy-mm-ddThh:mm" in the admin's own time zone (what the API layer converts).
function parse(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  return m ? { y: +m[1], mo: +m[2] - 1, d: +m[3], h: +m[4], mi: +m[5] } : null
}
const build = (y: number, mo: number, d: number, h: number, mi: number) => `${y}-${pad(mo + 1)}-${pad(d)}T${pad(h)}:${pad(mi)}`

// Shown in Buddhist-era years like the rest of the admin; typing accepts either era.
function toText(value: string) {
  const p = parse(value)
  return p ? `${pad(p.d)}/${pad(p.mo + 1)}/${p.y + yearOffset()} ${pad(p.h)}:${pad(p.mi)}` : ''
}

function fromText(text: string) {
  const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*$/.exec(text)
  if (!m) return null
  const [d, mo, rawYear, h, mi] = m.slice(1).map(Number)
  // Either calendar can be typed, whatever the language.
  const y = rawYear > 2400 ? rawYear - 543 : rawYear
  const date = new Date(y, mo - 1, d, h, mi)
  const valid = date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d && h < 24 && mi < 60
  return valid ? build(y, mo - 1, d, h, mi) : null
}

interface DateTimeFieldProps {
  id: string
  value: string
  onChange: (value: string) => void
  /** Time used when a day is picked on an empty field, e.g. 00:00 for a start and 23:59 for an end. */
  defaultTime?: [number, number]
  invalid?: boolean
}

export function DateTimeField({ id, value, onChange, defaultTime = [0, 0], invalid }: DateTimeFieldProps) {
  const current = parse(value)
  const today = new Date()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(toText(value))
  const [view, setView] = useState({ y: current?.y ?? today.getFullYear(), mo: current?.mo ?? today.getMonth() })
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => setText(toText(value)), [value])

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const cells = useMemo(() => {
    const first = new Date(view.y, view.mo, 1).getDay()
    const days = new Date(view.y, view.mo + 1, 0).getDate()
    return [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  }, [view])

  const time = current ?? { h: defaultTime[0], mi: defaultTime[1] }
  const shiftMonth = (delta: number) => setView(({ y, mo }) => ({ y: y + Math.floor((mo + delta) / 12), mo: (mo + delta + 12) % 12 }))
  const pickDay = (d: number) => onChange(build(view.y, view.mo, d, time.h, time.mi))
  const setTime = (h: number, mi: number) => {
    const base = current ?? { y: today.getFullYear(), mo: today.getMonth(), d: today.getDate() }
    onChange(build(base.y, base.mo, base.d, h, mi))
  }
  const commitText = () => {
    if (!text.trim()) return onChange('')
    const next = fromText(text)
    if (next) onChange(next)
    else setText(toText(value))
  }
  const isSelected = (d: number) => current?.y === view.y && current.mo === view.mo && current.d === d
  const isToday = (d: number) => today.getFullYear() === view.y && today.getMonth() === view.mo && today.getDate() === d
  const selectClass = 'rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm text-gray-800 outline-none focus:border-rose-400'

  return (
    <div ref={rootRef} className="relative">
      <div
        className={`flex items-center rounded-xl border bg-gray-50 focus-within:ring-2 ${
          invalid ? 'border-red-300 focus-within:ring-red-100' : 'border-gray-200 focus-within:border-rose-400 focus-within:ring-rose-100'
        }`}
      >
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          placeholder="วว/ดด/ปปปป ชช:นน"
          onChange={(event) => setText(event.target.value)}
          onBlur={commitText}
          onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), commitText())}
          className="w-full bg-transparent px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400"
        />
        <button type="button" onClick={() => setOpen((v) => !v)} aria-label="เลือกวันและเวลา" aria-expanded={open} className="mr-1 rounded-lg p-2 text-gray-400 hover:bg-rose-50 hover:text-rose-500">
          <FiCalendar size={16} />
        </button>
      </div>

      {open && (
        <div role="dialog" aria-label="เลือกวันและเวลา" className="absolute left-0 z-30 mt-2 w-[19rem] rounded-2xl border border-gray-100 bg-white p-4 shadow-xl shadow-gray-300/40">
          <div className="mb-3 flex items-center justify-between">
            <button type="button" onClick={() => shiftMonth(-1)} aria-label="เดือนก่อนหน้า" className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100">
              <FiChevronLeft size={18} />
            </button>
            <p className="text-sm font-semibold text-gray-800">
              {MONTHS[view.mo]} {view.y + yearOffset()}
            </p>
            <button type="button" onClick={() => shiftMonth(1)} aria-label="เดือนถัดไป" className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100">
              <FiChevronRight size={18} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
            {WEEKDAYS.map((w, i) => (
              <span key={w} className={`py-1 font-medium ${i === 0 ? 'text-rose-400' : 'text-gray-400'}`}>
                {w}
              </span>
            ))}
            {cells.map((d, i) =>
              d === null ? (
                <span key={`e${i}`} />
              ) : (
                <button
                  key={d}
                  type="button"
                  onClick={() => pickDay(d)}
                  className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-sm ${
                    isSelected(d)
                      ? 'bg-rose-500 font-semibold text-white shadow-sm shadow-rose-500/40'
                      : isToday(d)
                        ? 'font-semibold text-rose-500 ring-1 ring-rose-200 hover:bg-rose-50'
                        : 'text-gray-700 hover:bg-rose-50'
                  }`}
                >
                  {d}
                </button>
              ),
            )}
          </div>

          <div className="mt-3 flex items-center gap-2 border-t border-gray-100 pt-3">
            <FiClock size={15} className="text-gray-400" />
            <select aria-label="ชั่วโมง" value={time.h} onChange={(e) => setTime(+e.target.value, time.mi)} className={selectClass}>
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {pad(h)}
                </option>
              ))}
            </select>
            <span className="text-gray-400">:</span>
            <select aria-label="นาที" value={time.mi} onChange={(e) => setTime(time.h, +e.target.value)} className={selectClass}>
              {Array.from({ length: 60 }, (_, m) => (
                <option key={m} value={m}>
                  {pad(m)}
                </option>
              ))}
            </select>
            <span className="text-xs text-gray-400">น. (24 ชม.)</span>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onChange('')
                setOpen(false)
              }}
              className="text-xs font-medium text-gray-400 hover:text-rose-500"
            >
              ล้างค่า
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const n = new Date()
                  setView({ y: n.getFullYear(), mo: n.getMonth() })
                  onChange(build(n.getFullYear(), n.getMonth(), n.getDate(), n.getHours(), n.getMinutes()))
                }}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-rose-500 hover:bg-rose-50"
              >
                ตอนนี้
              </button>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-600">
                ตกลง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
