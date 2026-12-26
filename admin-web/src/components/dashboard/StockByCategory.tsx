import { Link } from 'react-router-dom'
import type { CategoryStat } from '../../types/dashboard'

const columns = 'grid grid-cols-[minmax(0,1fr)_4.25rem_3.75rem_2.5rem] items-center gap-x-1 sm:gap-x-3 sm:grid-cols-[11rem_minmax(0,1fr)_4.5rem_4rem_3.5rem]'

/** How much of each category can be sold today; the ones needing stock come first. */
export function StockByCategory({ categories }: { categories: CategoryStat[] }) {
  const rows = [...categories].sort((a, b) => b.out - a.out || b.low - a.low || b.ready - a.ready)
  const largest = Math.max(...rows.map(({ ready, low, out }) => ready + low + out), 1)
  return (
    <div className="text-sm">
      <div className={`${columns} border-b-2 border-ink pb-2 text-xs font-semibold text-gray-600`}>
        <span>หมวดหมู่</span>
        <span className="hidden sm:block" />
        <span className="flex items-center justify-end gap-1.5"><i className="h-2 w-2 rounded-sm bg-blue-500" />พร้อมขาย</span>
        <span className="flex items-center justify-end gap-1.5"><i className="h-2 w-2 rounded-sm bg-amber-500" />ใกล้หมด</span>
        <span className="flex items-center justify-end gap-1.5"><i className="h-2 w-2 rounded-sm bg-rose-500" />หมด</span>
      </div>
      <ul className="divide-y divide-gray-100">
        {rows.map(({ id, name, ready, low, out }) => (
          <li key={id}>
            <Link to={`/inventory/${id}`} className={`${columns} -mx-2 rounded px-2 py-2.5 hover:bg-gray-50`}>
              <span className="break-words font-medium text-gray-800">{name}</span>
              <span className="hidden h-2 min-w-1 gap-0.5 overflow-hidden rounded-r sm:flex" style={{ width: `${((ready + low + out) / largest) * 100}%` }} aria-hidden="true">
                {[[ready, 'bg-blue-500'], [low, 'bg-amber-500'], [out, 'bg-rose-500']].map(
                  ([count, color]) => Number(count) > 0 && <i key={color} className={`min-w-1 ${color}`} style={{ flexGrow: Number(count), flexBasis: 0 }} />,
                )}
              </span>
              <span className="text-right tabular-nums text-gray-800">{ready.toLocaleString()}</span>
              <span className={`text-right tabular-nums ${low ? 'font-semibold text-amber-700' : 'text-gray-300'}`}>{low}</span>
              <span className={`text-right tabular-nums ${out ? 'font-semibold text-rose-600' : 'text-gray-300'}`}>{out}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
