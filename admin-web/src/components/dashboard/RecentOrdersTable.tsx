import { Badge } from '../ui/Badge'
import { Link } from 'react-router-dom'
import { orderStatusMeta } from '../../types/order'
import type { RecentOrder } from '../../types/dashboard'
import { typed } from '../../i18n'

export function RecentOrdersTable({ orders }: { orders: RecentOrder[] }) {
  if (orders.length === 0) {
    return <p className="py-8 text-center text-sm text-gray-400">ยังไม่มีคำสั่งซื้อ</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="text-xs text-gray-400">
            <th className="pb-3 font-medium">เลขที่คำสั่งซื้อ</th>
            <th className="pb-3 font-medium">ลูกค้า</th>
            <th className="pb-3 font-medium">รายการสินค้า</th>
            <th className="pb-3 pr-4 text-right font-medium">ยอดรวม</th>
            <th className="pb-3 font-medium">สถานะ</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {orders.map((order) => (
            <tr key={order.id}>
              <td className="py-3 pr-4 font-medium">
                <Link to={`/manage/orders/${order.id}/edit`} className="whitespace-nowrap text-gray-800 underline-offset-2 hover:underline">
                  {order.code}
                </Link>
                <span className="block whitespace-nowrap text-xs font-normal text-gray-400">{order.date}</span>
              </td>
              <td className="whitespace-nowrap py-3 pr-4 text-gray-600">{typed(order.customer)}</td>
              <td className="max-w-[16rem] truncate py-3 pr-4 text-gray-600" title={typed(order.item)}>{typed(order.item)}</td>
              <td className="whitespace-nowrap py-3 pr-4 text-right font-medium tabular-nums text-gray-800">
                ฿{order.total.toLocaleString()}
                <span className={`block text-xs font-normal ${order.paid ? 'text-emerald-600' : 'text-gray-400'}`}>{order.paid ? 'ชำระแล้ว' : 'ยังไม่ชำระ'}</span>
              </td>
              <td className="py-3">
                <Badge variant={orderStatusMeta[order.status].variant}>{orderStatusMeta[order.status].label}</Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
