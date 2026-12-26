import { useState } from 'react'
import type { SalesTrendPoint } from '../../types/dashboard'

const baht = (value: number) => `฿${Math.round(value).toLocaleString()}`

/** Money received per day or per month, with the total and how it compares with the period before. */
export function SalesChart({ daily, monthly }: { daily: SalesTrendPoint[]; monthly: SalesTrendPoint[] }) {
  const [range, setRange] = useState<'daily' | 'monthly'>('daily')
  const points = range === 'daily' ? daily : monthly
  const total = points.reduce((sum, point) => sum + point.value, 0)
  const max = Math.max(...points.map((point) => point.value))

  return (
    <>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-800">ยอดขายที่ได้รับเงินแล้ว</h2>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{baht(total)}</p>
        </div>
        <div className="flex rounded-lg bg-gray-100 p-1 text-xs font-medium">
          {(['daily', 'monthly'] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={range === key}
              onClick={() => setRange(key)}
              className={`rounded-md px-3 py-1.5 ${range === key ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500'}`}
            >
              {key === 'daily' ? '7 วันล่าสุด' : '12 เดือนล่าสุด'}
            </button>
          ))}
        </div>
      </div>
      {max === 0 ? (
        <p className="flex h-44 items-center justify-center border-b border-gray-200 text-center text-sm text-gray-400">
          ยังไม่มียอดขายที่ได้รับเงินในช่วงนี้
        </p>
      ) : (
        <ul className="flex h-44 items-stretch gap-1 border-b border-gray-200 pb-px">
          {points.map((point) => (
            <li
              key={point.label}
              tabIndex={0}
              aria-label={`${point.label} ${baht(point.value)}`}
              className="group relative flex flex-1 flex-col items-center justify-end pt-6 outline-none"
            >
              <span
                className={`pointer-events-none absolute z-10 whitespace-nowrap rounded bg-ink px-2 py-1 text-xs font-medium tabular-nums text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100`}
                style={{ bottom: `calc(${(point.value / max) * 82}% + 6px)` }}
              >
                {baht(point.value)}
              </span>
              <span
                className="w-full max-w-10 rounded-t bg-blue-500 group-hover:bg-blue-600 group-focus-visible:bg-blue-600"
                style={{ height: `${(point.value / max) * 100}%`, minHeight: point.value > 0 ? 3 : 0 }}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {points.map((point) => (
          <span key={point.label} className="flex-1 text-center text-xs text-gray-500">{point.label}</span>
        ))}
      </div>
    </>
  )
}
