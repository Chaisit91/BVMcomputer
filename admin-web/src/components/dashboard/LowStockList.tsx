import { Link } from 'react-router-dom'
import type { LowStockItem } from '../../types/dashboard'
import { typed } from '../../i18n'

export function LowStockList({ items }: { items: LowStockItem[] }) {
  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-gray-400">สินค้าคงเหลือปกติทั้งหมด</p>
  }

  return (
    <ul className="-my-3 divide-y divide-gray-100">
      {items.map((item) => (
        <li key={item.id} className="py-3">
          <p title={typed(item.name)} className="line-clamp-2 break-words text-sm font-medium leading-snug text-gray-800">
            {typed(item.name)}
          </p>
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span
              className={`shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 font-semibold tabular-nums ${
                item.remaining === 0 ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {item.remaining === 0 ? 'หมดสต็อก' : `เหลือ ${item.remaining} ชิ้น`}
            </span>
            <span className="min-w-0 truncate text-gray-500">{item.category}</span>
            <Link to={item.href} className="btn-secondary ml-auto shrink-0 whitespace-nowrap !px-3 !py-1 !text-xs">
              เติมสต็อก
            </Link>
          </div>
        </li>
      ))}
    </ul>
  )
}
